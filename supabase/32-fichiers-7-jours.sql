alter table public.message_pieces add column if not exists efface_le timestamptz;

create table if not exists public.messagerie_nettoyage (
  id       bigint generated always as identity primary key,
  le       timestamptz not null default clock_timestamp(),
  effaces  integer not null default 0,
  octets   bigint not null default 0,
  statut   text not null
);
alter table public.messagerie_nettoyage enable row level security;
revoke all on public.messagerie_nettoyage from anon, authenticated;
grant select on public.messagerie_nettoyage to authenticated;
drop policy if exists "nettoyage : admin lit" on public.messagerie_nettoyage;
create policy "nettoyage : admin lit" on public.messagerie_nettoyage for select to authenticated using ((select public.est_admin()));

create or replace function public.piece_a_effacer(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from storage.objects o
    where o.bucket_id = 'chat-pieces' and o.name = n
      and not exists (select 1 from public.message_pieces p join public.message_signalements s on s.message_id = p.message_id
                      where p.chemin = o.name and s.statut = 'ouvert')
      and (o.created_at < clock_timestamp() - interval '7 days'
           or (o.created_at < clock_timestamp() - interval '1 day'
               and not exists (select 1 from public.message_pieces p join public.messages m on m.id = p.message_id
                               where p.chemin = o.name and m.supprime_le is null))))
$$;

create or replace function public.nettoyage_autorise(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(current_setting('storage.operation', true), '') in ('storage.object.delete', 'storage.object.delete_many', 'object.delete', 'object.delete_many')
     and public.piece_a_effacer(n)
$$;

create or replace function public.peut_voir_piece(n text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.message_pieces p join public.messages m on m.id = p.message_id
                 where p.chemin = n and m.supprime_le is null and m.cree_le > clock_timestamp() - interval '7 days'
                   and public.peut_voir_message(m.conversation_id, m.cree_le))
$$;

drop policy if exists "chat : nettoyage lecture" on storage.objects;
drop policy if exists "chat : nettoyage" on storage.objects;
create policy "chat : nettoyage lecture" on storage.objects for select to anon using (bucket_id = 'chat-pieces' and public.nettoyage_autorise(name));
create policy "chat : nettoyage" on storage.objects for delete to anon using (bucket_id = 'chat-pieces' and public.nettoyage_autorise(name));

create or replace function public.nettoyer_fichiers() returns integer
language plpgsql security definer set search_path = '' as $$
declare noms text[]; reste integer; st integer; corps text; total integer := 0; poids bigint := 0; lot bigint; etat text := 'ok'; i integer;
begin
  for i in 1..5 loop
    select array_agg(x.name), coalesce(sum(x.t), 0) into noms, lot
    from (select o.name, case when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]{1,12}$' then (o.metadata ->> 'size')::bigint else 0 end as t
          from storage.objects o where o.bucket_id = 'chat-pieces' and public.piece_a_effacer(o.name) order by o.created_at limit 100) x;
    exit when noms is null;
    begin
      perform 1 from pg_catalog.pg_extension where extname = 'http';
      if not found then etat := 'extension http absente'; exit; end if;
      execute 'select extensions.http_set_curlopt(''CURLOPT_TIMEOUT_MS'', ''25000'')';
      execute 'select r.status, r.content from extensions.http((''DELETE'', $1, array[extensions.http_header(''apikey'', $2)], ''application/json'', $3)::extensions.http_request) r'
        into st, corps
        using 'https://wqgnwbhwopzlwxnydgti.supabase.co/storage/v1/object/chat-pieces', 'sb_publishable_VaRKFcubLuArZeloJopz_g_WJdj8wLZ',
              jsonb_build_object('prefixes', to_jsonb(noms))::text;
    exception when others then etat := left('erreur : ' || sqlerrm, 200); exit;
    end;
    select count(*) into reste from storage.objects o where o.bucket_id = 'chat-pieces' and o.name = any (noms);
    total := total + cardinality(noms) - reste;
    if reste = 0 then poids := poids + lot; end if;
    if reste > 0 then etat := left('restants ' || reste || ', réponse ' || coalesce(st::text, '?') || ' ' || coalesce(corps, ''), 200); exit; end if;
  end loop;
  update public.message_pieces p set efface_le = clock_timestamp(), vignette = null, onde = null
  where p.efface_le is null and p.cree_le < clock_timestamp() - interval '7 days'
    and not exists (select 1 from storage.objects o where o.bucket_id = 'chat-pieces' and o.name = p.chemin);
  if total > 0 or etat <> 'ok' then insert into public.messagerie_nettoyage (effaces, octets, statut) values (total, poids, etat); end if;
  delete from public.messagerie_nettoyage where le < clock_timestamp() - interval '90 days';
  return total;
end;
$$;

revoke all on function public.piece_a_effacer(text), public.nettoyer_fichiers() from public, anon, authenticated;
revoke all on function public.nettoyage_autorise(text) from public, authenticated;
grant execute on function public.nettoyage_autorise(text) to anon;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('nettoyage-messagerie', '17 * * * *', 'select public.nettoyer_fichiers()');
  end if;
end $$;

select 'ok' as fichiers_7_jours;
