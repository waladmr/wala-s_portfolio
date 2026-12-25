create or replace function public.profil_public(id uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'nom', p.nom, 'photo', p.photo, 'depuis', p.cree_le,
    'niveau', c.niveau, 'xp', c.xp, 'badges', c.badges, 'fondateur', c.fondateur,
    'rang', (select count(*) + 1 from public.classement c2 where c2.visible and c2.xp > c.xp),
    'comptes', (select count(*) from public.classement where visible),
    'certificats', (select coalesce(json_agg(ce.formation order by ce.delivre_le), '[]')
                    from public.certificats ce where ce.user_id = p.id and not ce.revoque))
  from public.profils p left join public.classement c on c.user_id = p.id
  where p.id = profil_public.id and p.public;
$$;
revoke all on function public.profil_public(uuid) from public;
grant execute on function public.profil_public(uuid) to anon, authenticated;
drop function if exists public.admin_vider_fiche(uuid);
drop function if exists public.profil_membre(uuid);
drop function if exists public.fiche_json(uuid);
drop table if exists public.profils_fiches;
drop function if exists public.parcours_valide(jsonb);
drop function if exists public.etiquettes_valides(text[], integer);
select 'ok' as profil_membre_annule;
