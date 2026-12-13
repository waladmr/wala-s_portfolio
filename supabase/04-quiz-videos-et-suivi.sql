-- =====================================================================
--  Yousfi Academy — quiz après chaque vidéo, suivi du visionnage, reels regardés
--  À exécuter une fois dans Supabase (SQL Editor), après 01, 02 et 03.
--  1. video_questions : quiz propre à chaque vidéo (lecture : comptes connectés ; écriture : admin)
--  2. etat_etudiant   : suivi personnel (part de chaque vidéo regardée, reels terminés, scores des quiz vidéo)
--  3. Quiz des 11 vidéos de la formation « Initiation à la RDM »
--  Peut être relancé : la partie 3 remplace les questions de ces 11 vidéos.
-- =====================================================================

-- ---------- 1. Quiz des vidéos ----------
create table if not exists public.video_questions (
  id           bigint generated always as identity primary key,
  video_id     text not null references public.videos (id) on delete cascade,
  ordre        integer not null default 0,
  question     text not null,
  choix        text[] not null,
  bonne        smallint not null,          -- indice de la bonne réponse (0 = la première)
  explication  text,
  check (bonne >= 0 and bonne < coalesce(array_length(choix, 1), 0))
);
create index if not exists video_questions_video_ordre on public.video_questions (video_id, ordre);
alter table public.video_questions enable row level security;
drop policy if exists "quiz vidéo : lecture" on public.video_questions;
drop policy if exists "quiz vidéo : admin"   on public.video_questions;
create policy "quiz vidéo : lecture" on public.video_questions for select to authenticated
  using (exists (select 1 from public.videos v where v.id = video_id and (v.publie or public.est_admin())));
create policy "quiz vidéo : admin"   on public.video_questions for all to authenticated using (public.est_admin()) with check (public.est_admin());
revoke all on public.video_questions from anon;
grant select, insert, update, delete on public.video_questions to authenticated;

-- ---------- 2. Suivi personnel ----------
create table if not exists public.etat_etudiant (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  donnees     jsonb not null default '{}'::jsonb check (pg_column_size(donnees) < 200000),
  modifie_le  timestamptz not null default now()
);
alter table public.etat_etudiant enable row level security;
drop policy if exists "suivi : le sien"   on public.etat_etudiant;
drop policy if exists "suivi : admin lit" on public.etat_etudiant;
create policy "suivi : le sien"   on public.etat_etudiant for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "suivi : admin lit" on public.etat_etudiant for select to authenticated using (public.est_admin());
revoke all on public.etat_etudiant from anon;
grant select, insert, update, delete on public.etat_etudiant to authenticated;

-- ---------- 3. Quiz des vidéos RDM ----------
delete from public.video_questions where video_id in ('rdm-ch1-hypotheses', 'rdm-ch1-cohesion', 'rdm-ch1-contrainte', 'rdm-ch2-traction', 'rdm-ch2-dimensionnement', 'rdm-ch2-treillis', 'rdm-ch3-cisaillement', 'rdm-ch4-torsion', 'rdm-ch4-dimensionnement', 'rdm-ch5-flexion', 'rdm-ch5-deformee');
insert into public.video_questions (video_id, ordre, question, choix, bonne, explication)
select x.video_id, x.ordre, x.question, x.choix, x.bonne, x.explication
from (values
  ('rdm-ch1-hypotheses', 0, 'Que dit l''hypothèse de Navier-Bernoulli ?', array['Une section droite se gauchit toujours sous la charge', 'Une section droite plane reste plane et perpendiculaire à la ligne moyenne déformée', 'Les sections droites gardent toujours la même orientation', 'La ligne moyenne reste parfaitement droite']::text[], 1, 'Les sections planes restent planes et normales à la ligne moyenne déformée : c''est ce qui rend les calculs de la RDM possibles.'),
  ('rdm-ch1-hypotheses', 1, 'Quelles propriétés suppose-t-on pour le matériau en RDM ?', array['Homogène et isotrope', 'Hétérogène et anisotrope', 'Parfaitement plastique', 'Fragile uniquement']::text[], 0, 'Homogène : mêmes propriétés en tout point. Isotrope : mêmes propriétés dans toutes les directions.'),
  ('rdm-ch1-hypotheses', 2, 'Selon le principe de Saint-Venant, loin des points d''application des charges…', array['les contraintes sont nulles', 'les contraintes dépendent de la forme exacte des appuis', 'les contraintes ne dépendent que du torseur résultant des actions extérieures', 'la poutre ne se déforme plus']::text[], 2, 'Deux chargements de même torseur résultant donnent les mêmes contraintes, sauf au voisinage immédiat des points d''application.'),
  ('rdm-ch1-hypotheses', 3, 'Le principe de superposition permet…', array['d''additionner les effets de plusieurs charges calculés séparément', 'de remplacer une poutre par un treillis', 'd''ignorer le poids propre', 'de calculer en domaine plastique']::text[], 0, 'En élasticité linéaire et petites déformations, l''effet de plusieurs charges est la somme des effets de chaque charge seule.'),
  ('rdm-ch1-cohesion', 0, 'À quoi sert la coupure fictive d''une poutre ?', array['À calculer le poids de la poutre', 'À mettre en évidence les efforts intérieurs (forces de cohésion) dans une section', 'À trouver les réactions d''appui', 'À mesurer la déformation']::text[], 1, 'On coupe la poutre en deux par la pensée : l''équilibre d''un tronçon fait apparaître le torseur de cohésion.'),
  ('rdm-ch1-cohesion', 1, 'Dans le torseur de cohésion, N désigne…', array['l''effort tranchant', 'le moment de torsion', 'l''effort normal, porté par la ligne moyenne', 'le moment de flexion']::text[], 2, 'N est l''effort normal ; Ty et Tz les efforts tranchants ; Mt le moment de torsion ; Mfy et Mfz les moments de flexion.'),
  ('rdm-ch1-cohesion', 2, 'Si seule la composante Mt du torseur de cohésion est non nulle, la sollicitation est…', array['de la torsion', 'de la traction', 'du cisaillement', 'de la flexion pure']::text[], 0, 'Un moment autour de la ligne moyenne seul : c''est la torsion pure.'),
  ('rdm-ch1-cohesion', 3, 'Une sollicitation composée, c''est…', array['une sollicitation impossible à calculer', 'une sollicitation simple très intense', 'une combinaison de plusieurs sollicitations simples, par exemple flexion + torsion', 'une sollicitation qui ne concerne que les treillis']::text[], 2, 'Flexion + torsion dans un arbre, traction + flexion… Grâce à la superposition, on additionne les effets.'),
  ('rdm-ch1-cohesion', 4, 'Quel phénomène menace une poutre longue et élancée soumise à une compression ?', array['Le cisaillement', 'Le flambage', 'La torsion', 'La dilatation']::text[], 1, 'Au-delà d''une charge critique, la poutre comprimée fléchit brutalement sur le côté : c''est le flambage.'),
  ('rdm-ch1-contrainte', 0, 'Le vecteur contrainte en un point d''une facette représente…', array['la force intérieure par unité de surface qui s''exerce sur la facette', 'la force totale appliquée à la poutre', 'la déformation de la facette', 'le moment de la force sur la facette']::text[], 0, 'C''est la limite de ΔF/ΔS quand la surface ΔS tend vers zéro.'),
  ('rdm-ch1-contrainte', 1, 'La contrainte normale σ est…', array['contenue dans le plan de la section', 'toujours nulle en flexion', 'portée par la normale à la facette', 'la même chose que le moment']::text[], 2, 'σ est la projection du vecteur contrainte sur la normale ; τ est sa composante dans le plan de la facette.'),
  ('rdm-ch1-contrainte', 2, '1 MPa est égal à…', array['1 N/m²', '1 N/mm²', '1 kN/mm²', '10 N/mm²']::text[], 1, '1 MPa = 10⁶ Pa = 10⁶ N/m² = 1 N/mm². C''est pourquoi on travaille en N et en mm².'),
  ('rdm-ch1-contrainte', 3, 'La contrainte tangentielle τ est…', array['perpendiculaire à la section', 'contenue dans le plan de la section', 'toujours égale à σ', 'sans unité']::text[], 1, 'τ « glisse » dans le plan de la facette : elle est liée à l''effort tranchant et au moment de torsion.'),
  ('rdm-ch2-traction', 0, 'Une barre de section 100 mm² est tendue par N = 20 kN. Quelle est la contrainte ?', array['2 MPa', '20 MPa', '200 MPa', '2 000 MPa']::text[], 2, 'σ = N/S = 20 000 N / 100 mm² = 200 N/mm² = 200 MPa.'),
  ('rdm-ch2-traction', 1, 'Dans le domaine élastique, la loi de Hooke s''écrit…', array['σ = E·ε', 'σ = N·S', 'ε = E/σ', 'σ = G·γ']::text[], 0, 'La contrainte est proportionnelle à l''allongement relatif ε = ΔL/L ; E est le module de Young.'),
  ('rdm-ch2-traction', 2, 'Une barre d''acier (E = 200 000 MPa) de 1 000 mm de long subit σ = 200 MPa. Son allongement vaut…', array['0,1 mm', '1 mm', '10 mm', '2 mm']::text[], 1, 'ΔL = σ·L/E = 200 × 1 000 / 200 000 = 1 mm.'),
  ('rdm-ch2-traction', 3, 'Une barre bloquée entre deux murs est chauffée de ΔT. Elle subit…', array['une compression σ = E·α·ΔT', 'une traction σ = E·α·ΔT', 'aucune contrainte', 'un cisaillement']::text[], 0, 'La dilatation α·ΔT est empêchée : les murs compriment la barre d''une contrainte E·α·ΔT.'),
  ('rdm-ch2-traction', 4, 'Le coefficient de Poisson ν d''un acier vaut environ…', array['0,03', '0,3', '3', '30']::text[], 1, 'ν relie la contraction transversale à l''allongement longitudinal ; pour l''acier ν ≈ 0,3.'),
  ('rdm-ch2-dimensionnement', 0, 'La condition de résistance en traction s''écrit…', array['σ = N/S ≥ Re', 'σ = N/S ≤ Rpe, avec Rpe = Re/s', 'N ≤ E·S', 'S ≤ N/Re']::text[], 1, 'On limite la contrainte à la résistance pratique Rpe : la limite élastique Re divisée par le coefficient de sécurité s.'),
  ('rdm-ch2-dimensionnement', 1, 'Re = 240 MPa, s = 2 et N = 24 kN. Quelle section minimale faut-il ?', array['100 mm²', '200 mm²', '50 mm²', '400 mm²']::text[], 1, 'Rpe = 240/2 = 120 MPa, puis S ≥ N/Rpe = 24 000/120 = 200 mm².'),
  ('rdm-ch2-dimensionnement', 2, 'Près d''un trou ou d''un épaulement, la contrainte maximale vaut…', array['σmax = σnom / Kt', 'σmax = Kt · σnom, avec Kt > 1', 'σmax = σnom', 'σmax = 0']::text[], 1, 'Le changement brusque de section concentre les contraintes ; Kt se lit sur des abaques.'),
  ('rdm-ch2-dimensionnement', 3, 'En traction, sur une section inclinée, la contrainte tangentielle est maximale pour un angle de…', array['0°', '30°', '45°', '90°']::text[], 2, 'τ = σ·sin α·cos α, maximale à 45° où elle vaut σ/2.'),
  ('rdm-ch2-treillis', 0, 'Dans un treillis à nœuds articulés, chargé uniquement aux nœuds, chaque barre travaille en…', array['flexion', 'torsion', 'traction ou compression simple', 'cisaillement']::text[], 2, 'Chaque barre n''est chargée qu''à ses deux extrémités articulées : l''effort est porté par l''axe de la barre.'),
  ('rdm-ch2-treillis', 1, 'Pour un treillis plan, le degré d''hyperstatisme vaut…', array['h = b + r − 2n', 'h = b − r + n', 'h = 2n − b', 'h = b + r + 2n']::text[], 0, 'b barres et r inconnues d''appui pour 2 équations par nœud : h = b + r − 2n. Si h = 0, le treillis est isostatique.'),
  ('rdm-ch2-treillis', 2, 'Avec la méthode des nœuds, on écrit pour chaque nœud…', array['une équation de moment', 'deux équations d''équilibre des forces (ΣFx = 0, ΣFy = 0)', 'trois équations de moment', 'la loi de Hooke']::text[], 1, 'On isole un nœud où il n''y a que deux efforts inconnus, puis on avance de nœud en nœud.'),
  ('rdm-ch2-treillis', 3, 'La méthode de Ritter consiste à…', array['couper le treillis par une section qui traverse au plus trois barres inconnues', 'chauffer les barres', 'calculer les déplacements des nœuds', 'supprimer une barre']::text[], 0, 'L''équilibre d''une moitié du treillis, avec une équation de moment bien choisie, donne directement l''effort d''une barre.'),
  ('rdm-ch3-cisaillement', 0, 'En cisaillement simple, quelle composante du torseur de cohésion est non nulle ?', array['L''effort normal N', 'L''effort tranchant Ty', 'Le moment de torsion Mt', 'Le moment de flexion Mfz']::text[], 1, 'Seul l''effort tranchant existe ; N, Mt, Mfy et Mfz sont nuls.'),
  ('rdm-ch3-cisaillement', 1, 'Un rivet de 8 mm de diamètre travaille en double cisaillement. L''aire cisaillée vaut environ…', array['50,3 mm²', '100,5 mm²', '201 mm²', '25,1 mm²']::text[], 1, 'Deux plans de cisaillement : S = 2 × π × 8²/4 ≈ 100,5 mm².'),
  ('rdm-ch3-cisaillement', 2, 'La loi de Hooke en cisaillement s''écrit…', array['τ = E·ε', 'τ = G·γ', 'τ = T·S', 'γ = G·τ']::text[], 1, 'G est le module de Coulomb (élasticité transversale) et γ l''angle de glissement.'),
  ('rdm-ch3-cisaillement', 3, 'Pour un acier (E = 200 000 MPa, ν = 0,3), le module G = E / 2(1 + ν) vaut environ…', array['77 000 MPa', '200 000 MPa', '30 000 MPa', '154 000 MPa']::text[], 0, 'G = 200 000 / (2 × 1,3) ≈ 77 000 MPa.'),
  ('rdm-ch3-cisaillement', 4, 'Pour dimensionner au cisaillement, on vérifie…', array['T/S ≥ Rpg', 'T/S ≤ Rpg, avec Rpg = τe/s', 'T·S ≤ Re', 'S ≤ T/τe']::text[], 1, 'La contrainte tangentielle T/S doit rester sous la résistance pratique au glissement.'),
  ('rdm-ch4-torsion', 0, 'Pourquoi la théorie de la torsion exige-t-elle une section circulaire ?', array['Parce qu''elle est plus légère', 'Parce que ses sections restent planes en tournant : Bernoulli est vérifié', 'Parce qu''elle ne se déforme pas', 'Parce que G y est plus grand']::text[], 1, 'Une section rectangulaire se gauchit en torsion : on sort alors du cadre de la RDM.'),
  ('rdm-ch4-torsion', 1, 'L''angle unitaire de torsion θ est défini par…', array['θ = α·l', 'θ = α/l', 'θ = l/α', 'θ = Mt/α']::text[], 1, 'α/l est constant le long de l''arbre ; θ s''exprime en radians par millimètre.'),
  ('rdm-ch4-torsion', 2, 'Dans une section d''arbre en torsion, la contrainte τ = G·θ·ρ est…', array['uniforme sur toute la section', 'maximale au centre, nulle sur le contour', 'nulle au centre, maximale sur le contour', 'toujours nulle']::text[], 2, 'τ est proportionnelle à la distance ρ à l''axe : nulle au centre, maximale pour ρ = R.'),
  ('rdm-ch4-torsion', 3, 'Le moment d''inertie polaire d''un disque plein de diamètre d vaut…', array['π·d⁴/64', 'π·d⁴/32', 'π·d³/16', 'π·d²/4']::text[], 1, 'I₀ = π·d⁴/32. Le module de torsion I₀/R vaut π·d³/16.'),
  ('rdm-ch4-torsion', 4, 'Pendant l''essai de torsion, une génératrice droite tracée sur l''arbre devient…', array['une hélice', 'un cercle', 'une droite plus longue', 'une parabole']::text[], 0, 'Les sections tournent proportionnellement à leur distance à l''encastrement : la génératrice s''enroule en hélice.'),
  ('rdm-ch4-dimensionnement', 0, 'Un arbre plein transmet Mt = 200 N·m avec Rpg = 60 MPa. Diamètre minimal ?', array['≈ 12,8 mm', '≈ 25,7 mm', '≈ 51,4 mm', '≈ 33,3 mm']::text[], 1, 'π·d³/16 ≥ Mt/Rpg = 3 333 mm³, d''où d ≥ 25,7 mm.'),
  ('rdm-ch4-dimensionnement', 1, 'La puissance transmise par un arbre vaut…', array['P = Mt/ω', 'P = Mt·ω, ω en rad/s', 'P = Mt·n, n en tr/min', 'P = ω/Mt']::text[], 1, 'Si la vitesse est en tr/min, on convertit : ω = 2π·n/60.'),
  ('rdm-ch4-dimensionnement', 2, 'Un moteur de 15 kW tourne à 1 500 tr/min. Son moment de torsion vaut environ…', array['10 N·m', '95,5 N·m', '955 N·m', '9,55 N·m']::text[], 1, 'ω = 2π × 1 500/60 ≈ 157,1 rad/s, donc Mt = 15 000/157,1 ≈ 95,5 N·m.'),
  ('rdm-ch4-dimensionnement', 3, 'La résistance demande d ≥ 25,7 mm et la rigidité d ≥ 49,2 mm. Quel diamètre choisir ?', array['26 mm', '38 mm', '50 mm', '25 mm']::text[], 2, 'On garde toujours la condition la plus sévère : ici la rigidité, d''où 50 mm.'),
  ('rdm-ch4-dimensionnement', 4, 'Au fond d''une gorge, la contrainte maximale de torsion vaut…', array['τ₀ / Kts', 'Kts · τ₀, avec τ₀ = 16·Mt/(π·d³)', 'τ₀ + Kts', 'τ₀']::text[], 1, 'Kts se lit sur des abaques en fonction de r/d et D/d.'),
  ('rdm-ch5-flexion', 0, 'En flexion plane simple dans le plan xy, les composantes non nulles sont…', array['N et Mt', 'Ty et Mfz', 'Seulement Mfz', 'Tz et Mt']::text[], 1, 'Un effort tranchant et un moment de flexion dans le même plan. Si seul Mfz existe, c''est la flexion pure.'),
  ('rdm-ch5-flexion', 1, 'Où passe l''axe neutre d''une section en flexion ?', array['Par la fibre la plus tendue', 'Par le centre de gravité G de la section', 'Par la fibre la plus comprimée', 'Toujours à mi-hauteur, quelle que soit la section']::text[], 1, 'L''effort normal est nul, donc le moment statique par rapport à l''axe neutre est nul : il passe par G.'),
  ('rdm-ch5-flexion', 2, 'La relation fondamentale des contraintes normales en flexion est…', array['σ = −Mf·y / IGz', 'σ = Mf / S', 'σ = T / S', 'σ = Mf·IGz / y']::text[], 0, 'La contrainte varie linéairement avec y : nulle sur l''axe neutre, maximale sur la fibre la plus éloignée.'),
  ('rdm-ch5-flexion', 3, 'Pour une section rectangulaire b × h, le module de flexion IGz/ymax vaut…', array['b·h³/12', 'b·h²/6', 'b·h/2', 'b²·h/6']::text[], 1, 'IGz = b·h³/12 et ymax = h/2, donc IGz/ymax = b·h²/6.'),
  ('rdm-ch5-flexion', 4, 'Pour une section en T, les contraintes maximales de traction et de compression…', array['sont toujours égales', 'sont différentes, car G n''est pas à mi-hauteur', 'sont nulles', 'ne dépendent pas de Mf']::text[], 1, 'Les distances de G aux fibres extrêmes sont différentes : il faut vérifier les deux.'),
  ('rdm-ch5-deformee', 0, 'Dans une section rectangulaire, la contrainte tangentielle de flexion est répartie…', array['uniformément', 'de façon parabolique, maximale au centre de gravité', 'linéairement, maximale en haut', 'seulement sur les bords']::text[], 1, 'Nulle sur les faces supérieure et inférieure, maximale en G : τmax = 3T/(2·b·h).'),
  ('rdm-ch5-deformee', 1, 'Que dit la réciprocité des contraintes tangentielles ?', array['τxy = τyx', 'τxy = −σ', 'τxy = 0', 'τyx = 2·τxy']::text[], 0, 'La contrainte transversale et la contrainte longitudinale sont égales.'),
  ('rdm-ch5-deformee', 2, 'L''équation différentielle de la déformée s''écrit…', array['E·I·v″ = Mf', 'E·I·v = T', 'v″ = E·I·Mf', 'E·v′ = Mf·I']::text[], 0, 'On l''intègre deux fois : v′ donne la rotation, v la flèche. Les constantes viennent des conditions aux limites.'),
  ('rdm-ch5-deformee', 3, 'Flèche maximale d''une console de longueur L chargée par F à son extrémité ?', array['F·L²/(2·E·I)', 'F·L³/(3·E·I)', 'F·L³/(48·E·I)', 'F·L/(E·I)']::text[], 1, '|v max| = F·L³/(3·E·I), au bout libre (le signe moins du cours indique une flèche vers le bas).'),
  ('rdm-ch5-deformee', 4, 'Épaulement avec Kf = 1,65 et contrainte nominale 100 MPa. Contrainte maximale ?', array['100 MPa', '165 MPa', '60,6 MPa', '265 MPa']::text[], 1, 'σmax = Kf·σ₀ = 1,65 × 100 = 165 MPa.')
) as x (video_id, ordre, question, choix, bonne, explication)
where exists (select 1 from public.videos v where v.id = x.video_id);   -- ignore une vidéo supprimée entre-temps

-- Vérification : nombre de questions par vidéo
select video_id, count(*) as questions from public.video_questions group by video_id order by video_id;
