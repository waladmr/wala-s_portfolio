alter table public.messages drop constraint if exists messages_type_check;
alter table public.messages add constraint messages_type_check check (type in ('texte', 'image', 'audio', 'video', 'fichier', 'appel', 'systeme'));

create table if not exists public.appels (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations (id) on delete cascade,
  appelant_id      uuid not null references auth.users (id) on delete cascade,
  appele_id        uuid not null references auth.users (id) on delete cascade,
  video            boolean not null default false,
  etat             text not null default 'sonne' check (etat in ('sonne', 'accepte', 'refuse', 'manque', 'termine')),
  cree_le          timestamptz not null default clock_timestamp(),
  repondu_le       timestamptz,
  vu_le            timestamptz not null default clock_timestamp(),
  fini_le          timestamptz,
  check (appelant_id <> appele_id)
);
create index if not exists appels_appelant on public.appels (appelant_id, cree_le desc);
create index if not exists appels_appele on public.appels (appele_id, cree_le desc);
create index if not exists appels_ouverts on public.appels (vu_le) where etat in ('sonne', 'accepte');

create table if not exists public.appel_signaux (
  id         bigint generated always as identity primary key,
  appel_id   uuid not null references public.appels (id) on delete cascade,
  auteur_id  uuid not null references auth.users (id) on delete cascade,
  contenu    jsonb not null,
  cree_le    timestamptz not null default clock_timestamp()
);
create index if not exists appel_signaux_appel on public.appel_signaux (appel_id, id);

create or replace function public.clore_appel(p_appel uuid, p_etat text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a record; d timestamptz := clock_timestamp(); texte text; duree integer := 0;
begin
  update public.appels set etat = p_etat, fini_le = d where id = p_appel and etat in ('sonne', 'accepte') returning * into a;
  if not found then return false; end if;
  delete from public.appel_signaux where appel_id = p_appel;
  if a.repondu_le is not null then duree := greatest(0, floor(extract(epoch from (least(d, a.vu_le + interval '20 seconds') - a.repondu_le))))::integer; end if;
  texte := jsonb_build_object('a', 'appel', 'e', p_etat, 'v', a.video, 'd', duree, 'u', a.appelant_id)::text;
  insert into public.messages (conversation_id, auteur_id, type, contenu, cree_le)
  values (a.conversation_id, case when p_etat = 'manque' then a.appelant_id end, case when p_etat = 'manque' then 'appel' else 'systeme' end, texte, d);
  update public.conversations set dernier_message_le = d, modifie_le = d where id = a.conversation_id;
  return true;
end;
$$;

create or replace function public.clore_appels_perdus() returns integer
language plpgsql security definer set search_path = '' as $$
declare a record; n integer := 0;
begin
  for a in select id, etat from public.appels
           where (etat = 'sonne' and cree_le < clock_timestamp() - interval '55 seconds') or (etat = 'accepte' and vu_le < clock_timestamp() - interval '75 seconds') limit 200 loop
    if public.clore_appel(a.id, case when a.etat = 'sonne' then 'manque' else 'termine' end) then n := n + 1; end if;
  end loop;
  delete from public.appels where etat not in ('sonne', 'accepte') and fini_le < clock_timestamp() - interval '30 days';
  return n;
end;
$$;

create or replace function public.appeler(p_conversation uuid, p_video boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); autre uuid; typ text; id_appel uuid;
begin
  select c.type into typ from public.conversations c where c.id = p_conversation;
  if typ is null or not public.est_participant(p_conversation) then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if typ <> 'direct' then raise exception 'YA:appel_groupe'; end if;
  select p.user_id into autre from public.conversation_membres p where p.conversation_id = p_conversation and p.user_id <> moi and p.parti_le is null limit 1;
  if autre is null or not exists (select 1 from public.profils p where p.id = autre and p.desactive_le is null) then raise exception 'YA:destinataire'; end if;
  if public.bloque_entre(moi, autre) then raise exception 'YA:bloque'; end if;
  perform pg_advisory_xact_lock(hashtext('ya-appel'), hashtext(least(moi, autre)::text));
  perform pg_advisory_xact_lock(hashtext('ya-appel'), hashtext(greatest(moi, autre)::text));
  perform public.clore_appels_perdus();
  if (select count(*) from public.appels a where a.appelant_id = moi and a.cree_le > clock_timestamp() - interval '1 hour') >= 30
     or (select count(*) from public.appels a where a.appelant_id = moi and a.appele_id = autre and a.etat in ('manque', 'refuse') and a.cree_le > clock_timestamp() - interval '10 minutes') >= 5 then
    raise exception 'YA:debit_appels';
  end if;
  if exists (select 1 from public.appels a where a.etat in ('sonne', 'accepte') and moi in (a.appelant_id, a.appele_id)) then raise exception 'YA:deja_appel'; end if;
  if exists (select 1 from public.appels a where a.etat in ('sonne', 'accepte') and autre in (a.appelant_id, a.appele_id)) then raise exception 'YA:occupe'; end if;
  insert into public.appels (conversation_id, appelant_id, appele_id, video) values (p_conversation, moi, autre, coalesce(p_video, false)) returning id into id_appel;
  return id_appel;
end;
$$;

create or replace function public.repondre_appel(p_appel uuid, p_accepter boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi();
begin
  if not exists (select 1 from public.appels a where a.id = p_appel and a.appele_id = moi) then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  if not coalesce(p_accepter, false) then
    if not exists (select 1 from public.appels a where a.id = p_appel and a.etat = 'sonne') then return false; end if;
    return public.clore_appel(p_appel, 'refuse');
  end if;
  update public.appels set etat = 'accepte', repondu_le = clock_timestamp(), vu_le = clock_timestamp()
  where id = p_appel and etat = 'sonne' and cree_le > clock_timestamp() - interval '55 seconds';
  return found;
end;
$$;

create or replace function public.finir_appel(p_appel uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); a record;
begin
  select * into a from public.appels x where x.id = p_appel and moi in (x.appelant_id, x.appele_id);
  if not found then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  return public.clore_appel(p_appel, case when a.etat = 'accepte' then 'termine' when a.appele_id = moi then 'refuse' else 'manque' end);
end;
$$;

create or replace function public.battre_appel(p_appel uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.appels set vu_le = clock_timestamp() where id = p_appel and etat = 'accepte' and auth.uid() in (appelant_id, appele_id);
  return found;
end;
$$;

create or replace function public.envoyer_signal(p_appel uuid, p_contenu jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r bigint;
begin
  if not exists (select 1 from public.appels a where a.id = p_appel and a.etat = 'accepte' and moi in (a.appelant_id, a.appele_id)) then raise exception 'YA:appel_fini'; end if;
  if jsonb_typeof(p_contenu) <> 'object' or char_length(p_contenu::text) > 40000 then raise exception 'YA:signal'; end if;
  if (select count(*) from public.appel_signaux s where s.appel_id = p_appel and s.auteur_id = moi) >= 400 then raise exception 'YA:debit_appels'; end if;
  insert into public.appel_signaux (appel_id, auteur_id, contenu) values (p_appel, moi, p_contenu) returning id into r;
  return r;
end;
$$;

create or replace function public.serveurs_appel(p_appel uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); cle text; jeton text; st integer; corps text;
begin
  if not exists (select 1 from public.appels a where a.id = p_appel and a.etat in ('sonne', 'accepte') and moi in (a.appelant_id, a.appele_id)) then return '[]'::jsonb; end if;
  begin
    execute 'select max(decrypted_secret) filter (where name = ''turn_cle''), max(decrypted_secret) filter (where name = ''turn_jeton'') from vault.decrypted_secrets where name in (''turn_cle'', ''turn_jeton'')' into cle, jeton;
    if coalesce(cle, '') !~ '^[0-9a-f]{20,64}$' or coalesce(jeton, '') = '' then return '[]'::jsonb; end if;
    execute 'select extensions.http_set_curlopt(''CURLOPT_TIMEOUT_MS'', ''4000'')';
    execute 'select r.status, r.content from extensions.http((''POST'', $1, array[extensions.http_header(''Authorization'', ''Bearer '' || $2)], ''application/json'', ''{"ttl": 14400}'')::extensions.http_request) r'
      into st, corps using 'https://rtc.live.cloudflare.com/v1/turn/keys/' || cle || '/credentials/generate-ice-servers', jeton;
    if st not between 200 and 299 then return '[]'::jsonb; end if;
    return coalesce(corps::jsonb -> 'iceServers', '[]'::jsonb);
  exception when others then return '[]'::jsonb;
  end;
end;
$$;

alter table public.appels enable row level security;
alter table public.appel_signaux enable row level security;
revoke all on public.appels, public.appel_signaux from anon, authenticated;
grant select on public.appels, public.appel_signaux to authenticated;
drop policy if exists "appels : les miens" on public.appels;
drop policy if exists "signaux : mes appels" on public.appel_signaux;
create policy "appels : les miens" on public.appels for select to authenticated using ((select auth.uid()) in (appelant_id, appele_id));
create policy "signaux : mes appels" on public.appel_signaux for select to authenticated
  using (exists (select 1 from public.appels a where a.id = appel_id and (select auth.uid()) in (a.appelant_id, a.appele_id)));

revoke all on function public.clore_appel(uuid, text), public.clore_appels_perdus() from public, anon, authenticated;
revoke all on function public.appeler(uuid, boolean), public.repondre_appel(uuid, boolean), public.finir_appel(uuid), public.battre_appel(uuid),
  public.envoyer_signal(uuid, jsonb), public.serveurs_appel(uuid) from public, anon;
grant execute on function public.appeler(uuid, boolean), public.repondre_appel(uuid, boolean), public.finir_appel(uuid), public.battre_appel(uuid),
  public.envoyer_signal(uuid, jsonb), public.serveurs_appel(uuid) to authenticated;

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['appels', 'appel_signaux'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('appels-perdus', '*/2 * * * *', 'select public.clore_appels_perdus()');
  end if;
end $$;

select 'ok' as appels;
