create or replace function public.parcours_valide(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when p is null or jsonb_typeof(p) <> 'array' then false
    when jsonb_array_length(p) > 10 then false
    else not exists (
      select 1 from jsonb_array_elements(p) e
      where case when jsonb_typeof(e) <> 'object' then true else
        coalesce(e ->> 'type', '') not in ('etudes', 'experience')
        or jsonb_typeof(e -> 'lieu') is distinct from 'string' or char_length(btrim(e ->> 'lieu')) not between 1 and 100
        or char_length(coalesce(e ->> 'titre', '')) > 100
        or coalesce(e ->> 'debut', '') !~ '^((19|20)[0-9]{2})?$'
        or coalesce(e ->> 'fin', '') !~ '^((19|20)[0-9]{2})?$'
        or (e - array['type', 'lieu', 'titre', 'debut', 'fin']) <> '{}'::jsonb end)
  end;
$$;

create or replace function public.etiquettes_valides(p text[], p_max integer) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and cardinality(p) <= p_max
    and not exists (select 1 from unnest(p) x where x is null or char_length(btrim(x)) not between 1 and 40);
$$;

create table if not exists public.profils_fiches (
  user_id         uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  couverture      text,
  bio             text check (char_length(bio) <= 200),
  statut          text check (statut in ('etudes', 'stage', 'emploi', 'poste', 'diplome')),
  statut_detail   text check (char_length(statut_detail) <= 100),
  etablissement   text check (char_length(etablissement) <= 100),
  formation       text check (char_length(formation) <= 100),
  ville           text check (char_length(ville) <= 60),
  linkedin        text check (char_length(linkedin) <= 200 and linkedin ~ '^https://([a-z]{2,3}\.)?linkedin\.com/[A-Za-z0-9%_./-]+$'),
  competences     text[] not null default '{}',
  langues         text[] not null default '{}',
  parcours        jsonb  not null default '[]',
  visible         boolean not null default true,
  modifie_le      timestamptz not null default now(),
  constraint fiche_couverture_dossier check (couverture is null or (couverture like user_id::text || '/%' and char_length(couverture) <= 120 and couverture !~ '\.\.')),
  constraint fiche_competences check (public.etiquettes_valides(competences, 15)),
  constraint fiche_langues check (public.etiquettes_valides(langues, 6)),
  constraint fiche_parcours check (public.parcours_valide(parcours))
);
alter table public.profils_fiches enable row level security;
drop policy if exists "fiche : lire la sienne"     on public.profils_fiches;
drop policy if exists "fiche : creer la sienne"    on public.profils_fiches;
drop policy if exists "fiche : modifier la sienne" on public.profils_fiches;
create policy "fiche : lire la sienne"     on public.profils_fiches for select to authenticated using (user_id = (select auth.uid()) or (select public.est_admin()));
create policy "fiche : creer la sienne"    on public.profils_fiches for insert to authenticated with check (user_id = (select auth.uid()));
create policy "fiche : modifier la sienne" on public.profils_fiches for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.profils_fiches from anon, authenticated;
grant select, insert, update on public.profils_fiches to authenticated;

drop trigger if exists maj on public.profils_fiches;
create trigger maj before update on public.profils_fiches for each row execute function public.maj_modifie_le();

create or replace function public.fiche_json(p_id uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('couverture', f.couverture, 'bio', f.bio, 'statut', f.statut, 'statut_detail', f.statut_detail,
    'etablissement', f.etablissement, 'formation', f.formation, 'ville', f.ville, 'linkedin', f.linkedin,
    'competences', f.competences, 'langues', f.langues, 'parcours', f.parcours)
  from public.profils_fiches f where f.user_id = p_id;
$$;

create or replace function public.profil_membre(p_id uuid) returns json
language plpgsql stable security definer set search_path = '' as $$
declare moi uuid := auth.uid(); adm boolean; p public.profils; c public.classement; ouvert boolean;
begin
  if moi is null then raise exception 'non connecté' using errcode = '42501'; end if;
  adm := coalesce(public.est_admin(), false);
  select * into p from public.profils where id = p_id;
  if not found then return null; end if;
  if p_id <> moi and not adm and (p.desactive_le is not null or public.bloque_entre(moi, p_id)) then return null; end if;
  select * into c from public.classement where user_id = p_id;
  ouvert := p_id = moi or adm or coalesce((select f.visible from public.profils_fiches f where f.user_id = p_id), false);
  return json_build_object('id', p.id, 'nom', p.nom, 'photo', p.photo, 'depuis', p.cree_le,
    'niveau', c.niveau, 'xp', c.xp, 'badges', coalesce(c.badges, '{}'), 'fondateur', coalesce(c.fondateur, false),
    'visible', ouvert,
    'fiche', case when ouvert then public.fiche_json(p_id) end,
    'certificats', case when ouvert or p.public then (select coalesce(json_agg(ce.formation order by ce.delivre_le), '[]')
      from public.certificats ce where ce.user_id = p_id and not ce.revoque) else '[]'::json end);
end;
$$;

create or replace function public.profil_public(id uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'nom', p.nom, 'photo', p.photo, 'depuis', p.cree_le,
    'niveau', c.niveau, 'xp', c.xp, 'badges', c.badges, 'fondateur', c.fondateur,
    'rang', (select count(*) + 1 from public.classement c2 where c2.visible and c2.xp > c.xp),
    'comptes', (select count(*) from public.classement where visible),
    'fiche', (select public.fiche_json(p.id) from public.profils_fiches f where f.user_id = p.id and f.visible),
    'certificats', (select coalesce(json_agg(ce.formation order by ce.delivre_le), '[]')
                    from public.certificats ce where ce.user_id = p.id and not ce.revoque))
  from public.profils p left join public.classement c on c.user_id = p.id
  where p.id = profil_public.id and p.public;
$$;

create or replace function public.admin_vider_fiche(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.est_admin(), false) then raise exception 'réservé au fondateur' using errcode = '42501'; end if;
  delete from public.profils_fiches where user_id = p_id;
end;
$$;

revoke all on function public.fiche_json(uuid) from public, anon, authenticated;
revoke all on function public.profil_membre(uuid), public.admin_vider_fiche(uuid) from public, anon;
grant execute on function public.profil_membre(uuid), public.admin_vider_fiche(uuid) to authenticated;
revoke all on function public.profil_public(uuid) from public;
grant execute on function public.profil_public(uuid) to anon, authenticated;

select 'ok' as profil_membre;
