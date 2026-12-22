create or replace function public.bulle_appareil(cle uuid) returns json
language sql stable security definer set search_path = '' as $$
  with moi as (
         select n.user_id from public.notif_appareils n
         join public.profils p on p.id = n.user_id and p.desactive_le is null
         where n.cle = bulle_appareil.cle),
       non_lus as (
         select m.id, m.conversation_id, m.auteur_id, m.cree_le
         from moi
         join public.conversation_membres cm on cm.user_id = moi.user_id and cm.parti_le is null
         join public.messages m on m.conversation_id = cm.conversation_id
           and m.cree_le > greatest(coalesce(cm.lu_le, cm.rejoint_le), cm.rejoint_le)
           and m.auteur_id is distinct from moi.user_id and m.supprime_le is null and m.type <> 'systeme'),
       dernier as (
         select x.id, x.conversation_id, c.type, c.titre, p.nom, p.photo
         from (select * from non_lus order by cree_le desc limit 1) x
         join public.conversations c on c.id = x.conversation_id
         left join public.profils p on p.id = x.auteur_id)
  select case when exists (select 1 from moi) then json_build_object(
    'n', (select count(*) from non_lus),
    'id', (select d.id from dernier d),
    'conversation', (select d.conversation_id from dernier d),
    'nom', (select case when d.type = 'groupe' then d.titre else coalesce(nullif(btrim(d.nom), ''), 'Étudiant') end from dernier d),
    'photo', (select case when d.type = 'direct' then d.photo end from dernier d)
  ) end
$$;
revoke all on function public.bulle_appareil(uuid) from public;
grant execute on function public.bulle_appareil(uuid) to anon, authenticated;

select 'ok' as bulle;
