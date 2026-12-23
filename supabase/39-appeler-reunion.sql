create table if not exists public.reunion_appels (
  reunion_id  uuid not null references public.reunions (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  de_id       uuid not null references auth.users (id) on delete cascade,
  etat        text not null default 'sonne' check (etat in ('sonne', 'refuse')),
  fois        integer not null default 1,
  cree_le     timestamptz not null default clock_timestamp(),
  primary key (reunion_id, user_id)
);
create index if not exists reunion_appels_pour on public.reunion_appels (user_id, cree_le desc);
alter table public.reunion_appels enable row level security;
revoke all on public.reunion_appels from anon, authenticated;
grant select on public.reunion_appels to authenticated;
drop policy if exists "appels de réunion : mes groupes" on public.reunion_appels;
create policy "appels de réunion : mes groupes" on public.reunion_appels for select to authenticated using (public.reunion_voir(reunion_id));

create or replace function public.reunion_appeler(p_reunion uuid, p_cible uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r record; d timestamptz := clock_timestamp(); libres integer; ids uuid[];
begin
  if coalesce(public.reunion_role(p_reunion), 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  select x.id, x.conversation_id, c.titre into r from public.reunions x join public.conversations c on c.id = x.conversation_id where x.id = p_reunion and x.etat = 'ouverte';
  if not found then raise exception 'YA:reunion_finie'; end if;
  perform pg_advisory_xact_lock(hashtext('ya-reunion-appels'), hashtext(p_reunion::text));
  select 8 - count(*) into libres from public.reunion_membres where reunion_id = p_reunion and etat = 'present';
  if libres <= 0 then raise exception 'YA:reunion_pleine'; end if;
  with choisis as (
    select cm.user_id from public.conversation_membres cm
    join public.profils p on p.id = cm.user_id and p.desactive_le is null
    left join public.reunion_membres m on m.reunion_id = p_reunion and m.user_id = cm.user_id
    left join public.reunion_appels a on a.reunion_id = p_reunion and a.user_id = cm.user_id
    where cm.conversation_id = r.conversation_id and cm.parti_le is null and cm.user_id <> moi
      and (p_cible is null or cm.user_id = p_cible)
      and coalesce(m.etat, 'sorti') = 'sorti'
      and (a.user_id is null or (a.fois < 5 and a.cree_le < d - interval '30 seconds'))
    order by m.entre_le desc nulls last, cm.user_id limit libres
  ), poses as (
    insert into public.reunion_appels as z (reunion_id, user_id, de_id, cree_le) select p_reunion, user_id, moi, d from choisis
    on conflict (reunion_id, user_id) do update set de_id = moi, etat = 'sonne', fois = z.fois + 1, cree_le = d
    returning z.user_id
  ) select array_agg(user_id) into ids from poses;
  if ids is null then
    if p_cible is not null then raise exception 'YA:reunion_appel'; end if;
    return 0;
  end if;
  perform public.prevenir_appareils(ids, 'appel', jsonb_build_object('conversation', r.conversation_id, 'video', true,
    'nom', (select coalesce(nullif(btrim(p.nom), ''), 'Étudiant') from public.profils p where p.id = moi) || ' · ' || coalesce(r.titre, 'Groupe')));
  return cardinality(ids);
end;
$$;

create or replace function public.reunion_refuser(p_reunion uuid) returns void
language sql security definer set search_path = '' as $$
  update public.reunion_appels set etat = 'refuse' where reunion_id = p_reunion and user_id = auth.uid() and etat = 'sonne'
$$;

revoke all on function public.reunion_appeler(uuid, uuid), public.reunion_refuser(uuid) from public, anon, authenticated;
grant execute on function public.reunion_appeler(uuid, uuid), public.reunion_refuser(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reunion_appels') then
    alter publication supabase_realtime add table public.reunion_appels;
  end if;
end $$;

select 'ok' as appeler_reunion;
