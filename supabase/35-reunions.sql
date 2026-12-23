create table if not exists public.reunions (
  id                uuid primary key default gen_random_uuid(),
  conversation_id   uuid not null references public.conversations (id) on delete cascade,
  cree_par          uuid references auth.users (id) on delete set null,
  etat              text not null default 'ouverte' check (etat in ('ouverte', 'finie')),
  verrou            boolean not null default false,
  salle_attente     boolean not null default false,
  micro_libre       boolean not null default true,
  camera_libre      boolean not null default true,
  partage_libre     boolean not null default true,
  reactions_libres  boolean not null default true,
  epingle           uuid,
  cree_le           timestamptz not null default clock_timestamp(),
  fini_le           timestamptz
);
create unique index if not exists reunions_ouverte on public.reunions (conversation_id) where etat = 'ouverte';

create table if not exists public.reunion_membres (
  reunion_id  uuid not null references public.reunions (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  session     uuid not null,
  etat        text not null check (etat in ('attente', 'present', 'sorti', 'exclu')),
  role        text not null default 'membre' check (role in ('hote', 'cohote', 'membre')),
  micro       boolean not null default false,
  camera      boolean not null default false,
  partage     boolean not null default false,
  micro_ok    boolean,
  camera_ok   boolean,
  partage_ok  boolean,
  main_le     timestamptz,
  entre_le    timestamptz,
  sorti_le    timestamptz,
  secondes    integer not null default 0,
  primary key (reunion_id, user_id)
);

create table if not exists public.reunion_presence (
  reunion_id  uuid not null references public.reunions (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  vu_le       timestamptz not null default clock_timestamp(),
  primary key (reunion_id, user_id)
);

create table if not exists public.reunion_signaux (
  id          bigint generated always as identity primary key,
  reunion_id  uuid not null references public.reunions (id) on delete cascade,
  de_id       uuid not null references auth.users (id) on delete cascade,
  a_id        uuid not null references auth.users (id) on delete cascade,
  contenu     jsonb not null,
  cree_le     timestamptz not null default clock_timestamp()
);
create index if not exists reunion_signaux_pour on public.reunion_signaux (reunion_id, a_id, id);

create or replace function public.reunion_role(p_reunion uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.reunion_membres m join public.reunions r on r.id = m.reunion_id and r.etat = 'ouverte'
  where m.reunion_id = p_reunion and m.user_id = auth.uid() and m.etat = 'present'
$$;

create or replace function public.reunion_voir(p_reunion uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.reunions r where r.id = p_reunion and public.est_participant(r.conversation_id))
$$;

create or replace function public.reunion_clore(p_reunion uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; d timestamptz := clock_timestamp(); n integer;
begin
  update public.reunions set etat = 'finie', fini_le = d where id = p_reunion and etat = 'ouverte' returning * into r;
  if not found then return; end if;
  update public.reunion_membres set secondes = secondes + greatest(0, extract(epoch from (d - entre_le)))::integer, sorti_le = d, etat = 'sorti', micro = false, camera = false, partage = false
  where reunion_id = p_reunion and etat = 'present';
  update public.reunion_membres set etat = 'sorti' where reunion_id = p_reunion and etat = 'attente';
  delete from public.reunion_signaux where reunion_id = p_reunion;
  delete from public.reunion_presence where reunion_id = p_reunion;
  select count(*) into n from public.reunion_membres where reunion_id = p_reunion and entre_le is not null;
  insert into public.messages (conversation_id, auteur_id, type, contenu, cree_le)
  values (r.conversation_id, null, 'systeme', jsonb_build_object('a', 'reunion', 'e', 'fin', 'd', extract(epoch from (d - r.cree_le))::integer, 'n', n)::text, d);
  update public.conversations set dernier_message_le = d, modifie_le = d where id = r.conversation_id;
end;
$$;

create or replace function public.reunion_faire_sortir(p_reunion uuid, p_user uuid, p_etat text) returns void
language plpgsql security definer set search_path = '' as $$
declare d timestamptz := clock_timestamp(); x record; suivant uuid;
begin
  select * into x from public.reunion_membres where reunion_id = p_reunion and user_id = p_user and etat in ('present', 'attente') for update;
  if not found then return; end if;
  update public.reunion_membres set etat = p_etat, sorti_le = d, micro = false, camera = false, partage = false, main_le = null,
    secondes = secondes + case when x.etat = 'present' then greatest(0, extract(epoch from (d - x.entre_le)))::integer else 0 end,
    role = case when role = 'hote' then 'cohote' else role end
  where reunion_id = p_reunion and user_id = p_user;
  delete from public.reunion_presence where reunion_id = p_reunion and user_id = p_user;
  delete from public.reunion_signaux where reunion_id = p_reunion and (de_id = p_user or a_id = p_user);
  update public.reunions set epingle = null where id = p_reunion and epingle = p_user;
  if x.etat <> 'present' then return; end if;
  select m.user_id into suivant from public.reunion_membres m where m.reunion_id = p_reunion and m.etat = 'present' order by (m.role = 'cohote') desc, m.entre_le limit 1;
  if suivant is null then perform public.reunion_clore(p_reunion);
  elsif x.role = 'hote' then update public.reunion_membres set role = 'hote' where reunion_id = p_reunion and user_id = suivant;
  end if;
end;
$$;

create or replace function public.reunions_nettoyer() returns integer
language plpgsql security definer set search_path = '' as $$
declare x record; n integer := 0;
begin
  for x in select p.reunion_id, p.user_id from public.reunion_presence p where p.vu_le < clock_timestamp() - interval '60 seconds' limit 300 loop
    perform public.reunion_faire_sortir(x.reunion_id, x.user_id, 'sorti'); n := n + 1;
  end loop;
  for x in select r.id from public.reunions r where r.etat = 'ouverte' and r.cree_le < clock_timestamp() - interval '2 minutes'
           and not exists (select 1 from public.reunion_membres m where m.reunion_id = r.id and m.etat = 'present') loop
    perform public.reunion_clore(x.id); n := n + 1;
  end loop;
  delete from public.reunions where etat = 'finie' and fini_le < clock_timestamp() - interval '30 days';
  return n;
end;
$$;

create or replace function public.reunion_entrer(p_conversation uuid, p_session uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r record; x record; d timestamptz := clock_timestamp(); rg text; nouveau boolean := false; e text; ro text;
begin
  if p_session is null then raise exception 'YA:reunion'; end if;
  rg := public.msg_role(p_conversation, moi);
  if rg is null then raise exception 'YA:non_membre' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('ya-reunion'), hashtext(p_conversation::text));
  perform public.reunions_nettoyer();
  select * into r from public.reunions where conversation_id = p_conversation and etat = 'ouverte';
  if not found then
    if (select count(*) from public.reunions where cree_par = moi and cree_le > d - interval '1 hour') >= 10 then raise exception 'YA:debit_appels'; end if;
    insert into public.reunions (conversation_id, cree_par) values (p_conversation, moi) returning * into r;
    nouveau := true;
    insert into public.messages (conversation_id, auteur_id, type, contenu, cree_le) values (p_conversation, moi, 'appel', jsonb_build_object('a', 'reunion', 'e', 'debut', 'i', r.id, 'u', moi)::text, d);
    update public.conversations set dernier_message_le = d, modifie_le = d where id = p_conversation;
  end if;
  select * into x from public.reunion_membres where reunion_id = r.id and user_id = moi;
  if x.etat = 'exclu' then raise exception 'YA:reunion_exclu'; end if;
  ro := case when nouveau then 'hote' when x.role is not null then x.role when rg in ('proprietaire', 'admin') then 'cohote' else 'membre' end;
  if ro = 'membre' and r.verrou and coalesce(x.etat, '') <> 'present' then raise exception 'YA:reunion_verrou'; end if;
  e := case when ro = 'membre' and r.salle_attente and x.entre_le is null then 'attente' else 'present' end;
  if e = 'present' and (select count(*) from public.reunion_membres where reunion_id = r.id and etat = 'present' and user_id <> moi) >= 8 then raise exception 'YA:reunion_pleine'; end if;
  if x.etat = 'present' then
    update public.reunion_membres set secondes = secondes + greatest(0, extract(epoch from (d - entre_le)))::integer where reunion_id = r.id and user_id = moi;
    delete from public.reunion_signaux where reunion_id = r.id and (de_id = moi or a_id = moi);
  end if;
  insert into public.reunion_membres (reunion_id, user_id, session, etat, role, entre_le) values (r.id, moi, p_session, e, ro, case when e = 'present' then d end)
  on conflict (reunion_id, user_id) do update set session = p_session, etat = e, role = ro, entre_le = case when e = 'present' then d else public.reunion_membres.entre_le end,
    micro = false, camera = false, partage = false, main_le = null, sorti_le = null;
  insert into public.reunion_presence (reunion_id, user_id, vu_le) values (r.id, moi, d) on conflict (reunion_id, user_id) do update set vu_le = d;
  return jsonb_build_object('id', r.id, 'etat', e, 'role', ro);
end;
$$;

create or replace function public.reunion_battre(p_reunion uuid, p_session uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.reunion_membres m join public.reunions r on r.id = m.reunion_id and r.etat = 'ouverte'
                 where m.reunion_id = p_reunion and m.user_id = auth.uid() and m.session = p_session and m.etat in ('present', 'attente')) then return false; end if;
  update public.reunion_presence set vu_le = clock_timestamp() where reunion_id = p_reunion and user_id = auth.uid();
  perform public.reunion_faire_sortir(p.reunion_id, p.user_id, 'sorti') from public.reunion_presence p where p.reunion_id = p_reunion and p.vu_le < clock_timestamp() - interval '60 seconds';
  return true;
end;
$$;

create or replace function public.reunion_sortir(p_reunion uuid, p_session uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.reunion_membres where reunion_id = p_reunion and user_id = auth.uid() and session = p_session) then perform public.reunion_faire_sortir(p_reunion, auth.uid(), 'sorti'); end if;
end;
$$;

create or replace function public.reunion_moi(p_reunion uuid, p_reglages jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); m record; r record; chef boolean;
begin
  select * into r from public.reunions where id = p_reunion and etat = 'ouverte';
  select * into m from public.reunion_membres where reunion_id = p_reunion and user_id = moi and etat = 'present' for update;
  if r.id is null or m.user_id is null then raise exception 'YA:reunion_finie'; end if;
  chef := m.role <> 'membre';
  if (p_reglages -> 'micro') = 'true'::jsonb and not chef and not coalesce(m.micro_ok, r.micro_libre) then raise exception 'YA:reunion_micro'; end if;
  if (p_reglages -> 'camera') = 'true'::jsonb and not chef and not coalesce(m.camera_ok, r.camera_libre) then raise exception 'YA:reunion_camera'; end if;
  if (p_reglages -> 'partage') = 'true'::jsonb then
    if not chef and not coalesce(m.partage_ok, r.partage_libre) then raise exception 'YA:reunion_partage'; end if;
    if exists (select 1 from public.reunion_membres x where x.reunion_id = p_reunion and x.user_id <> moi and x.partage and x.etat = 'present') then
      if not chef then raise exception 'YA:reunion_partage_pris'; end if;
      update public.reunion_membres set partage = false where reunion_id = p_reunion and user_id <> moi and partage;
    end if;
  end if;
  update public.reunion_membres set
    micro = case when jsonb_typeof(p_reglages -> 'micro') = 'boolean' then (p_reglages ->> 'micro')::boolean else micro end,
    camera = case when jsonb_typeof(p_reglages -> 'camera') = 'boolean' then (p_reglages ->> 'camera')::boolean else camera end,
    partage = case when jsonb_typeof(p_reglages -> 'partage') = 'boolean' then (p_reglages ->> 'partage')::boolean else partage end,
    main_le = case when jsonb_typeof(p_reglages -> 'main') = 'boolean' then case when (p_reglages ->> 'main')::boolean then coalesce(main_le, clock_timestamp()) end else main_le end
  where reunion_id = p_reunion and user_id = moi;
end;
$$;

create or replace function public.reunion_regler(p_reunion uuid, p_options jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if coalesce(public.reunion_role(p_reunion), 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  update public.reunions set
    verrou = case when jsonb_typeof(p_options -> 'verrou') = 'boolean' then (p_options ->> 'verrou')::boolean else verrou end,
    salle_attente = case when jsonb_typeof(p_options -> 'salle_attente') = 'boolean' then (p_options ->> 'salle_attente')::boolean else salle_attente end,
    micro_libre = case when jsonb_typeof(p_options -> 'micro_libre') = 'boolean' then (p_options ->> 'micro_libre')::boolean else micro_libre end,
    camera_libre = case when jsonb_typeof(p_options -> 'camera_libre') = 'boolean' then (p_options ->> 'camera_libre')::boolean else camera_libre end,
    partage_libre = case when jsonb_typeof(p_options -> 'partage_libre') = 'boolean' then (p_options ->> 'partage_libre')::boolean else partage_libre end,
    reactions_libres = case when jsonb_typeof(p_options -> 'reactions_libres') = 'boolean' then (p_options ->> 'reactions_libres')::boolean else reactions_libres end
  where id = p_reunion returning * into r;
  update public.reunion_membres m set micro = micro and coalesce(micro_ok, r.micro_libre), camera = camera and coalesce(camera_ok, r.camera_libre), partage = partage and coalesce(partage_ok, r.partage_libre)
  where m.reunion_id = p_reunion and m.role = 'membre' and m.etat = 'present'
    and ((micro and not coalesce(micro_ok, r.micro_libre)) or (camera and not coalesce(camera_ok, r.camera_libre)) or (partage and not coalesce(partage_ok, r.partage_libre)));
end;
$$;

create or replace function public.reunion_agir(p_reunion uuid, p_action text, p_cible uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := auth.uid(); ro text := public.reunion_role(p_reunion); c record;
begin
  if coalesce(ro, 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  if p_action = 'muet_tous' then update public.reunion_membres set micro = false where reunion_id = p_reunion and role = 'membre' and micro; return; end if;
  if p_action = 'camera_tous' then update public.reunion_membres set camera = false where reunion_id = p_reunion and role = 'membre' and camera; return; end if;
  if p_action = 'mains_tous' then update public.reunion_membres set main_le = null where reunion_id = p_reunion and main_le is not null; return; end if;
  if p_action = 'finir' then if ro <> 'hote' then raise exception 'YA:droits' using errcode = '42501'; end if; perform public.reunion_clore(p_reunion); return; end if;
  if p_action = 'epingler' then
    update public.reunions set epingle = (select m.user_id from public.reunion_membres m where m.reunion_id = p_reunion and m.user_id = p_cible and m.etat = 'present') where id = p_reunion; return;
  end if;
  if p_action = 'admettre_tous' then
    for c in select user_id from public.reunion_membres where reunion_id = p_reunion and etat = 'attente' loop perform public.reunion_agir(p_reunion, 'admettre', c.user_id); end loop; return;
  end if;
  select * into c from public.reunion_membres where reunion_id = p_reunion and user_id = p_cible;
  if not found or p_cible = moi then raise exception 'YA:introuvable'; end if;
  if c.role = 'hote' or (c.role = 'cohote' and ro <> 'hote') then raise exception 'YA:droits' using errcode = '42501'; end if;
  case p_action
    when 'muet' then update public.reunion_membres set micro = false where reunion_id = p_reunion and user_id = p_cible;
    when 'camera_off' then update public.reunion_membres set camera = false where reunion_id = p_reunion and user_id = p_cible;
    when 'partage_off' then update public.reunion_membres set partage = false where reunion_id = p_reunion and user_id = p_cible;
    when 'parole' then update public.reunion_membres set micro_ok = true, main_le = null where reunion_id = p_reunion and user_id = p_cible;
    when 'parole_off' then update public.reunion_membres set micro_ok = false, micro = false where reunion_id = p_reunion and user_id = p_cible;
    when 'partage_ok' then update public.reunion_membres set partage_ok = true where reunion_id = p_reunion and user_id = p_cible;
    when 'main' then update public.reunion_membres set main_le = null where reunion_id = p_reunion and user_id = p_cible;
    when 'exclure' then
      if c.etat in ('present', 'attente') then perform public.reunion_faire_sortir(p_reunion, p_cible, 'exclu'); end if;
    when 'reprendre' then update public.reunion_membres set etat = 'sorti' where reunion_id = p_reunion and user_id = p_cible and etat = 'exclu';
    when 'admettre' then
      if (select count(*) from public.reunion_membres where reunion_id = p_reunion and etat = 'present') >= 8 then raise exception 'YA:reunion_pleine'; end if;
      update public.reunion_membres set etat = 'present', entre_le = clock_timestamp() where reunion_id = p_reunion and user_id = p_cible and etat = 'attente';
    when 'cohote' then if ro <> 'hote' then raise exception 'YA:droits' using errcode = '42501'; end if; update public.reunion_membres set role = 'cohote' where reunion_id = p_reunion and user_id = p_cible;
    when 'membre' then if ro <> 'hote' then raise exception 'YA:droits' using errcode = '42501'; end if; update public.reunion_membres set role = 'membre' where reunion_id = p_reunion and user_id = p_cible;
    else raise exception 'YA:reunion';
  end case;
end;
$$;

create or replace function public.reunion_signal(p_reunion uuid, p_a uuid, p_contenu jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); n bigint;
begin
  if (select count(*) from public.reunion_membres m join public.reunions r on r.id = m.reunion_id and r.etat = 'ouverte'
      where m.reunion_id = p_reunion and m.user_id in (moi, p_a) and m.etat = 'present') <> 2 then raise exception 'YA:reunion_finie'; end if;
  if jsonb_typeof(p_contenu) <> 'object' or char_length(p_contenu::text) > 40000 then raise exception 'YA:signal'; end if;
  if (select count(*) from public.reunion_signaux s where s.reunion_id = p_reunion and s.de_id = moi and s.cree_le > clock_timestamp() - interval '1 minute') >= 400 then raise exception 'YA:debit_appels'; end if;
  insert into public.reunion_signaux (reunion_id, de_id, a_id, contenu) values (p_reunion, moi, p_a, p_contenu) returning id into n;
  return n;
end;
$$;

create or replace function public.reunion_liste_presence(p_reunion uuid) returns table (nom text, role text, entre_le timestamptz, sorti_le timestamptz, secondes integer)
language sql stable security definer set search_path = '' as $$
  select public.msg_nom(m.user_id), m.role, m.entre_le, m.sorti_le,
         m.secondes + case when m.etat = 'present' then greatest(0, extract(epoch from (clock_timestamp() - m.entre_le)))::integer else 0 end
  from public.reunion_membres m
  where m.reunion_id = p_reunion and m.entre_le is not null
    and exists (select 1 from public.reunion_membres x where x.reunion_id = p_reunion and x.user_id = auth.uid() and x.role <> 'membre')
  order by m.role = 'hote' desc, m.role = 'cohote' desc, 1
$$;

alter table public.reunions enable row level security;
alter table public.reunion_membres enable row level security;
alter table public.reunion_presence enable row level security;
alter table public.reunion_signaux enable row level security;
revoke all on public.reunions, public.reunion_membres, public.reunion_presence, public.reunion_signaux from anon, authenticated;
grant select on public.reunions, public.reunion_membres, public.reunion_signaux to authenticated;
drop policy if exists "réunions : mes groupes" on public.reunions;
drop policy if exists "participants : mes groupes" on public.reunion_membres;
drop policy if exists "signaux de réunion : les miens" on public.reunion_signaux;
create policy "réunions : mes groupes" on public.reunions for select to authenticated using (public.est_participant(conversation_id));
create policy "participants : mes groupes" on public.reunion_membres for select to authenticated using (public.reunion_voir(reunion_id));
create policy "signaux de réunion : les miens" on public.reunion_signaux for select to authenticated using (a_id = (select auth.uid()));

do $$
declare f record; t text;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'reunion\_%' or p.proname = 'reunions_nettoyer') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname not in ('reunion_role', 'reunion_clore', 'reunion_faire_sortir', 'reunions_nettoyer') then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['reunions', 'reunion_membres', 'reunion_signaux'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('reunions-perdues', '*/2 * * * *', 'select public.reunions_nettoyer()');
  end if;
end $$;

select 'ok' as reunions;
