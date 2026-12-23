drop function if exists public.reunion_ouvrir_micro(uuid, uuid);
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

revoke all on function public.reunion_moi(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.reunion_moi(uuid, jsonb) to authenticated;
alter table public.reunion_membres drop column if exists micro_accord;
alter table public.reunion_membres drop column if exists micro_demande;
select 'ok' as annulation;
