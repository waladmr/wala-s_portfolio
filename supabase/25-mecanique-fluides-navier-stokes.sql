create table if not exists public.sauvegarde_documents_20261220 as select * from public.documents;
create table if not exists public.sauvegarde_liens_documents_20261220 as select id as video_id, document_id from public.videos where document_id is not null;
alter table public.sauvegarde_documents_20261220 enable row level security;
alter table public.sauvegarde_liens_documents_20261220 enable row level security;
revoke all on public.sauvegarde_documents_20261220, public.sauvegarde_liens_documents_20261220 from anon, authenticated;

update public.playlists set
  titre = 'Mécanique des fluides : continuité et Navier–Stokes',
  description = 'Équation de continuité et équations de Navier–Stokes d''un fluide newtonien incompressible, développées en coordonnées cartésiennes (x, y, z) puis cylindriques (r, θ, z).',
  objectifs = array['Poser les hypothèses d''un fluide newtonien incompressible', 'Écrire l''équation de continuité en coordonnées cartésiennes et cylindriques', 'Développer l''accélération particulaire et les équations de Navier–Stokes', 'Projeter les équations sur les axes (x, y, z) et (r, θ, z)'],
  youtube_liste = 'PLIXcT1-zG1pA'
where id = 'mecanique-fluides';

update public.videos set document_id = null where document_id is not null;
delete from public.documents;

insert into public.documents (id, titre, categorie_id, fichier, pages, description, ordre, publie) values
  ('mf-equations-cartesiennes', 'Équations fondamentales en coordonnées cartésiennes', 'fluides', 'documents/mecanique-fluides/equations-cartesiennes.pdf', 7, 'Continuité et Navier–Stokes d''un fluide newtonien incompressible, projetées sur (x, y, z).', 1, true),
  ('mf-equations-cylindriques', 'Équations fondamentales en coordonnées cylindriques', 'fluides', 'documents/mecanique-fluides/equations-cylindriques.pdf', 8, 'Continuité et Navier–Stokes d''un fluide newtonien incompressible, projetées sur (r, θ, z).', 2, true),
  ('mf-acceleration-cylindrique', 'Accélération particulaire en coordonnées cylindriques', 'fluides', 'documents/mecanique-fluides/acceleration-cylindrique.pdf', 5, 'Développement pas à pas de la dérivée particulaire du vecteur vitesse en (r, θ, z).', 3, true),
  ('mf-seance-1-tableau', 'Séance en ligne 1 : tableau', 'fluides', 'documents/mecanique-fluides/seance-1-tableau.pdf', 18, 'Le tableau de la séance de révision : hypothèses, continuité et Navier–Stokes.', 4, true),
  ('mf-seance-2-tableau', 'Séance en ligne 2 : tableau', 'fluides', 'documents/mecanique-fluides/seance-2-tableau.pdf', 18, 'Le tableau de la deuxième séance de révision.', 5, true)
on conflict (id) do nothing;

select public.synchroniser_youtube() as videos_ajoutees;

update public.videos_versions set titre = 'Séance de révision (partie 1) : continuité et Navier–Stokes' where video_id = 'yt-x8r-EYQHFM0' and langue = 'fr';
update public.videos_versions set titre = 'Séance de révision (partie 2) : continuité et Navier–Stokes' where video_id = 'yt-BmikIs3JOcA' and langue = 'fr';

select (select titre from public.playlists where id = 'mecanique-fluides') as formation,
       (select string_agg(vv.titre || ' = ' || vv.youtube, ' ; ' order by v.ordre) from public.videos v join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr' where v.playlist_id = 'mecanique-fluides') as lecons,
       (select count(*) from public.documents) as fiches;
