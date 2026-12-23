alter table public.messages add column if not exists transfere boolean not null default false;
alter table public.reunions add column if not exists bruit_fort boolean not null default false;
alter table public.reunion_membres add column if not exists premier_le timestamptz;

create table if not exists public.reunion_questions (
  reunion_id  uuid not null references public.reunions (id) on delete cascade,
  cle         text not null check (cle ~ '^[a-z0-9]{1,12}$'),
  auteur_id   uuid references auth.users (id) on delete set null,
  texte       text not null default '' check (char_length(texte) <= 200),
  options     jsonb not null,
  bonne       smallint,
  reponses    jsonb not null default '{}'::jsonb,
  cree_le     timestamptz not null default clock_timestamp(),
  primary key (reunion_id, cle)
);
create index if not exists reunion_questions_auteur on public.reunion_questions (auteur_id);
alter table public.reunion_questions enable row level security;
revoke all on public.reunion_questions from anon, authenticated;

create or replace function public.transferer_message(p_id uuid, p_conversation uuid, p_contenu text, p_pieces jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); d timestamptz := clock_timestamp(); r jsonb;
begin
  r := public.envoyer_message(p_id, p_conversation, p_contenu, p_pieces);
  update public.messages set transfere = true where id = (r ->> 'id')::uuid and auteur_id = moi and cree_le >= d;
  return r;
end;
$$;

create or replace function public.reunion_premiere_entree() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.premier_le is null then new.premier_le := new.entre_le; end if;
  return new;
end;
$$;
drop trigger if exists premiere_entree on public.reunion_membres;
create trigger premiere_entree before insert or update of entre_le on public.reunion_membres for each row execute function public.reunion_premiere_entree();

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
  values (r.conversation_id, null, 'systeme', jsonb_build_object('a', 'reunion', 'e', 'fin', 'i', r.id, 'd', extract(epoch from (d - r.cree_le))::integer, 'n', n)::text, d);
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
    reactions_libres = case when jsonb_typeof(p_options -> 'reactions_libres') = 'boolean' then (p_options ->> 'reactions_libres')::boolean else reactions_libres end,
    bruit_fort = case when jsonb_typeof(p_options -> 'bruit_fort') = 'boolean' then (p_options ->> 'bruit_fort')::boolean else bruit_fort end
  where id = p_reunion returning * into r;
  update public.reunion_membres m set micro = micro and coalesce(micro_ok, r.micro_libre), camera = camera and coalesce(camera_ok, r.camera_libre), partage = partage and coalesce(partage_ok, r.partage_libre)
  where m.reunion_id = p_reunion and m.role = 'membre' and m.etat = 'present'
    and ((micro and not coalesce(micro_ok, r.micro_libre)) or (camera and not coalesce(camera_ok, r.camera_libre)) or (partage and not coalesce(partage_ok, r.partage_libre)));
end;
$$;

create or replace function public.reunion_question_garder(p_reunion uuid, p_question jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); n integer; ok jsonb; b integer; k text := p_question ->> 'i';
begin
  if not exists (select 1 from public.reunions r join public.reunion_membres m on m.reunion_id = r.id and m.user_id = moi and m.role <> 'membre' and m.entre_le is not null and m.etat <> 'exclu'
                 where r.id = p_reunion and (r.etat = 'ouverte' or r.fini_le > clock_timestamp() - interval '10 minutes')) then raise exception 'YA:droits' using errcode = '42501'; end if;
  if coalesce(k, '') !~ '^[a-z0-9]{1,12}$' or jsonb_typeof(p_question -> 'o') is distinct from 'array' or char_length(coalesce(p_question ->> 't', '')) > 200 then raise exception 'YA:reunion'; end if;
  n := jsonb_array_length(p_question -> 'o');
  if n not between 2 and 4 or exists (select 1 from jsonb_array_elements(p_question -> 'o') e where jsonb_typeof(e.value) <> 'string' or char_length(e.value #>> '{}') > 80) then raise exception 'YA:reunion'; end if;
  b := case when coalesce(p_question ->> 'b', '') ~ '^[0-3]$' and (p_question ->> 'b')::integer < n then (p_question ->> 'b')::integer end;
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into ok
  from jsonb_each(case when jsonb_typeof(p_question -> 'r') = 'object' then p_question -> 'r' else '{}'::jsonb end) e
  where e.value::text ~ '^[0-3]$' and (e.value #>> '{}')::integer < n
    and exists (select 1 from public.reunion_membres m where m.reunion_id = p_reunion and m.user_id::text = e.key and m.entre_le is not null);
  perform 1 from public.reunions r where r.id = p_reunion for update;
  if exists (select 1 from public.reunion_questions q where q.reunion_id = p_reunion and q.cle = k and q.auteur_id is distinct from moi) then raise exception 'YA:droits' using errcode = '42501'; end if;
  if (select count(*) from public.reunion_questions q where q.reunion_id = p_reunion and q.cle <> k) >= 60 then raise exception 'YA:reunion'; end if;
  insert into public.reunion_questions (reunion_id, cle, auteur_id, texte, options, bonne, reponses)
  values (p_reunion, k, moi, btrim(coalesce(p_question ->> 't', '')), p_question -> 'o', b, ok)
  on conflict (reunion_id, cle) do update set reponses = excluded.reponses, bonne = excluded.bonne;
end;
$$;

create or replace function public.reunion_bilan(p_reunion uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := public.msg_moi(); r record; d timestamptz := clock_timestamp();
begin
  select x.*, c.titre as groupe into r from public.reunions x join public.conversations c on c.id = x.conversation_id where x.id = p_reunion;
  if not found or coalesce(public.msg_role(r.conversation_id, moi), 'membre') = 'membre' then raise exception 'YA:droits' using errcode = '42501'; end if;
  return jsonb_build_object('id', r.id, 'conversation', r.conversation_id, 'groupe', r.groupe, 'debut', r.cree_le, 'fin', r.fini_le,
    'cours', (select s.titre from public.seances s where s.conversation_id = r.conversation_id and s.etat = 'prevue'
              and s.debut between r.cree_le - interval '45 minutes' and coalesce(r.fini_le, d) order by abs(extract(epoch from (s.debut - r.cree_le))) limit 1),
    'presents', (select coalesce(jsonb_agg(jsonb_build_object('u', p.user_id, 'nom', p.nom, 'role', p.role, 'entree', p.entree, 'sortie', p.sortie, 'secondes', p.secondes) order by p.role <> 'hote', p.role <> 'cohote', p.nom), '[]'::jsonb)
                 from (select m.user_id, public.msg_nom(m.user_id) as nom, m.role, coalesce(m.premier_le, m.entre_le) as entree, case when m.etat <> 'present' then m.sorti_le end as sortie,
                              m.secondes + case when m.etat = 'present' then greatest(0, extract(epoch from (d - m.entre_le)))::integer else 0 end as secondes
                       from public.reunion_membres m where m.reunion_id = r.id and m.entre_le is not null) p),
    'absents', (select coalesce(jsonb_agg(a.nom order by a.nom), '[]'::jsonb)
                from (select public.msg_nom(cm.user_id) as nom from public.conversation_membres cm where cm.conversation_id = r.conversation_id and cm.parti_le is null
                      and cm.rejoint_le <= coalesce(r.fini_le, d) and not exists (select 1 from public.reunion_membres m where m.reunion_id = r.id and m.user_id = cm.user_id and m.entre_le is not null)) a),
    'questions', (select coalesce(jsonb_agg(jsonb_build_object('t', q.texte, 'o', q.options, 'b', q.bonne, 'r', q.reponses) order by q.cree_le), '[]'::jsonb) from public.reunion_questions q where q.reunion_id = r.id));
end;
$$;

revoke all on function public.transferer_message(uuid, uuid, text, jsonb), public.reunion_premiere_entree(), public.reunion_clore(uuid), public.reunion_regler(uuid, jsonb),
  public.reunion_question_garder(uuid, jsonb), public.reunion_bilan(uuid) from public, anon, authenticated;
grant execute on function public.transferer_message(uuid, uuid, text, jsonb), public.reunion_regler(uuid, jsonb), public.reunion_question_garder(uuid, jsonb), public.reunion_bilan(uuid) to authenticated;

select 'ok' as bilan;
