drop function if exists public.reunion_bilan(uuid);
drop function if exists public.reunion_question_garder(uuid, jsonb);
drop function if exists public.transferer_message(uuid, uuid, text, jsonb);
drop trigger if exists premiere_entree on public.reunion_membres;
drop function if exists public.reunion_premiere_entree();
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

drop table if exists public.reunion_questions;
alter table public.messages drop column if exists transfere;
alter table public.reunions drop column if exists bruit_fort;
alter table public.reunion_membres drop column if exists premier_le;
select 'ok' as annulation;
