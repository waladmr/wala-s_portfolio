-- Yousfi Academy — 4 nouveaux reels (YouTube Shorts de la chaîne Yousfi Academy), ajoutés à la fin de la liste.
-- Sans thème : les reels ne sont pas classés par thème.
-- N'écrase rien : si un reel du même identifiant existe déjà, il est laissé tel quel.
insert into public.reels (id, titre, categorie_id, date_publication, duree, fichier, youtube, miniature, description, ordre, publie)
select v.id, v.titre, v.categorie_id, date '2026-12-15', null, null, v.youtube, null, v.description,
       (select coalesce(max(ordre), -1) from public.reels) + v.rang, true
from (values
  ('mechanical-engineering', 'What Is Mechanical Engineering', null::text, 'pCdVF5ma3Xg', 'What does a mechanical engineer actually do? A quick tour of the field.', 1),
  ('mechanical-system',      'What Is a Mechanical System',    null, 'zHAdWJBeUvo', 'Parts, links and motion: what makes something a mechanical system?', 2),
  ('what-is-force',          'What Is Force ?',                null, '4ULHNpXAijg', 'Push, pull, newtons: the idea of force in under a minute.', 3),
  ('what-is-motion',         'What Is Motion ?',               null, 'tHD2bFWhpEs', 'Position, speed and reference frame: what it really means for something to move.', 4)
) as v (id, titre, categorie_id, youtube, description, rang)
on conflict (id) do nothing;

select id, titre, youtube, ordre from public.reels order by ordre;

-- 15/12/2026 : aucun reel n'a de thème (demande de l'admin).
update public.reels set categorie_id = null where categorie_id is not null;
