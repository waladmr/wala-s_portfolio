alter table public.reunion_membres add column if not exists micro_accord boolean not null default false;
alter table public.reunion_membres add column if not exists micro_demande timestamptz;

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
    micro_accord = case when jsonb_typeof(p_reglages -> 'accord') = 'boolean' then (p_reglages ->> 'accord')::boolean else micro_accord end,
    micro_demande = case when (p_reglages -> 'micro') = 'true'::jsonb or (p_reglages -> 'demande') = 'false'::jsonb then null else micro_demande end,
    main_le = case when jsonb_typeof(p_reglages -> 'main') = 'boolean' then case when (p_reglages ->> 'main')::boolean then coalesce(main_le, clock_timestamp()) end else main_le end
  where reunion_id = p_reunion and user_id = moi;
end;
$$;

create or replace function public.reunion_ouvrir_micro(p_reunion uuid, p_cible uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d timestamptz := clock_timestamp(); libre boolean; n integer;
begin
  if not coalesce(public.est_admin(), false) or public.reunion_role(p_reunion) is null then raise exception 'YA:droits' using errcode = '42501'; end if;
  select r.micro_libre into libre from public.reunions r where r.id = p_reunion;
  update public.reunion_membres m set micro_demande = d, micro_ok = case when m.role <> 'membre' or coalesce(m.micro_ok, libre) then m.micro_ok else true end
  where m.reunion_id = p_reunion and m.etat = 'present' and not m.micro and m.user_id <> moi and (p_cible is null or m.user_id = p_cible)
    and (m.micro_demande is null or m.micro_demande < d - interval '5 seconds');
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.reunion_moi(uuid, jsonb), public.reunion_ouvrir_micro(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reunion_moi(uuid, jsonb), public.reunion_ouvrir_micro(uuid, uuid) to authenticated;

select 'ok' as micro;
