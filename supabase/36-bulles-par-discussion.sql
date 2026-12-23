create or replace function public.bulles_appareil(cle uuid) returns json
language sql stable security definer set search_path = '' as $$
  with moi as (
         select n.user_id from public.notif_appareils n
         join public.profils p on p.id = n.user_id and p.desactive_le is null
         where n.cle = bulles_appareil.cle),
       non_lus as (
         select m.id, m.conversation_id, m.auteur_id, m.cree_le,
                count(*) over (partition by m.conversation_id) as n,
                row_number() over (partition by m.conversation_id order by m.cree_le desc, m.id desc) as rang
         from moi
         join public.conversation_membres cm on cm.user_id = moi.user_id and cm.parti_le is null
         join public.messages m on m.conversation_id = cm.conversation_id
           and m.cree_le > greatest(coalesce(cm.lu_le, cm.rejoint_le), cm.rejoint_le)
           and m.auteur_id is distinct from moi.user_id and m.supprime_le is null and m.type <> 'systeme'),
       discussions as (
         select x.id, x.conversation_id, x.n, x.cree_le,
                case when c.type = 'groupe' then c.titre else coalesce(nullif(btrim(p.nom), ''), 'Étudiant') end as nom,
                case when c.type = 'direct' then p.photo end as photo
         from non_lus x
         join public.conversations c on c.id = x.conversation_id
         left join public.profils p on p.id = x.auteur_id
         where x.rang = 1
         order by x.cree_le desc limit 20)
  select case when exists (select 1 from moi) then json_build_object(
    'n', (select count(*) from non_lus),
    'discussions', coalesce((select json_agg(json_build_object(
        'conversation', d.conversation_id, 'id', d.id, 'n', d.n, 'nom', d.nom, 'photo', d.photo) order by d.cree_le desc) from discussions d), '[]'::json)
  ) end
$$;
revoke all on function public.bulles_appareil(uuid) from public;
grant execute on function public.bulles_appareil(uuid) to anon, authenticated;

select 'ok' as bulles;
