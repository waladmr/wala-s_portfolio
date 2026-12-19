insert into public.playlists (id, titre, categorie_id, annee, module, description, objectifs, ordre, publie)
values
  ('mecanique-fluides', 'Mécanique des fluides : les bases pour l''ingénieur', 'fluides', 1, null,
   'Statique des fluides, conservation de la masse et équation de Bernoulli, pertes de charge et dimensionnement des conduites.',
   array['Calculer une pression et une poussée hydrostatique', 'Appliquer la conservation du débit et l''équation de Bernoulli', 'Distinguer écoulement laminaire et turbulent avec le nombre de Reynolds', 'Estimer les pertes de charge d''un circuit'], 1, true),
  ('dynamique-bases', 'Notions de base de la dynamique', 'dynamique', 1, null,
   'Cinématique du point et du solide, principe fondamental de la dynamique, énergie cinétique et puissance.',
   array['Décrire le mouvement d''un point et d''un solide', 'Appliquer le principe fondamental de la dynamique', 'Calculer une énergie cinétique et un moment d''inertie', 'Utiliser le théorème de l''énergie cinétique'], 2, true),
  ('solidworks', 'SOLIDWORKS : de l''esquisse à la mise en plan', 'cao', 1, null,
   'Esquisses contraintes, fonctions volumiques, assemblages et mises en plan cotées, avec la méthode des certifications CSWA et CSWP.',
   array['Créer des esquisses entièrement contraintes', 'Modéliser des pièces avec les fonctions volumiques', 'Assembler des pièces avec des contraintes', 'Produire une mise en plan cotée'], 3, true),
  ('catia', 'CATIA V5 : conception de pièces et d''assemblages', 'cao', 2, null,
   'Ateliers Sketcher, Part Design, Assembly Design et Drafting de CATIA V5, appliqués à des pièces mécaniques.',
   array['Naviguer dans les ateliers de CATIA V5', 'Concevoir une pièce dans Part Design', 'Assembler un mécanisme dans Assembly Design', 'Éditer un dessin de définition dans Drafting'], 4, true),
  ('usinage', 'Production par enlèvement de matière', 'fabrication', 2, null,
   'Tournage, fraisage et perçage : outils coupants, conditions de coupe, gammes d''usinage et calcul des temps de fabrication.',
   array['Choisir un procédé d''usinage adapté à une pièce', 'Déterminer les conditions de coupe', 'Rédiger une gamme d''usinage', 'Estimer le temps et le coût de fabrication'], 5, true)
on conflict (id) do nothing;

select id, titre, categorie_id, annee, ordre from public.playlists order by ordre;
