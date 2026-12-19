-- Yousfi Academy — 7 nouveaux reels (YouTube Shorts de la chaîne Yousfi Academy), sans thème.
-- Dans le fil, à date égale, le dernier de la liste passe en premier : le rang est donc inversé pour garder l'ordre
-- donné par le fondateur (Speed en premier). N'écrase rien si un reel du même identifiant existe déjà.
insert into public.reels (id, titre, categorie_id, date_publication, duree, fichier, youtube, miniature, description, ordre, publie)
select v.id, v.titre, null, date '2026-12-19', null, null, v.youtube, null, v.description,
       (select coalesce(max(ordre), -1) from public.reels) + v.rang, true
from (values
  ('what-is-speed',                 'What Is Speed ?',                 'XtZHRlIjfnQ', 'Distance, time and units: what speed really measures, in under a minute.', 7),
  ('what-is-acceleration',          'What Is Acceleration ?',          '-EKlutOewaI', 'How quickly speed changes, and why it matters in every moving machine.', 6),
  ('what-is-mass',                  'What Is Mass ?',                  'XZ3BNHomA70', 'Mass is not weight: the amount of matter and its resistance to motion.', 5),
  ('what-is-energy',                'What Is Energy ?',                'rzJFtorpslU', 'Kinetic, potential and more: the capacity to do work, explained simply.', 4),
  ('what-is-mechanical-work',       'What Is Mechanical Work ?',       'nbqvGkKAKCw', 'Force times displacement: when a force really does work, and when it does not.', 3),
  ('what-is-mechanical-power',      'What Is Mechanical Power ?',      'P-IP_8Xgfj4', 'Work per second: watts, torque and speed in a few seconds.', 2),
  ('what-is-strength-of-materials', 'What Is Strength of Materials ?', 'C9muNlstCx0', 'Stress, strain and failure: the science that keeps parts from breaking.', 1)
) as v (id, titre, youtube, description, rang)
on conflict (id) do nothing;

select id, titre, youtube, ordre from public.reels order by date_publication desc, ordre desc limit 8;

-- 19/12/2026 : ordre inversé à la demande du fondateur (Strength of Materials en premier, Speed en dernier)
with r as (select id, ordre from public.reels where date_publication = date '2026-12-19'),
     b as (select min(ordre) + max(ordre) as s from r)
update public.reels p set ordre = b.s - r.ordre from r, b where p.id = r.id;
