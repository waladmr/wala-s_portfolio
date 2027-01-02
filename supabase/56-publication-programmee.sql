create or replace function public.marquer_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.publie then
    new.publier_le := null;
    if tg_op = 'INSERT' then new.publie_le := coalesce(new.publie_le, now());
    elsif not old.publie then new.publie_le := now();
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.marquer_publication() from public, anon, authenticated;

alter table public.playlists add column if not exists publier_le timestamptz, add column if not exists publie_le timestamptz;
drop trigger if exists publication on public.playlists;
create trigger publication before insert or update of publie, publier_le on public.playlists for each row execute function public.marquer_publication();
alter table public.videos add column if not exists publier_le timestamptz, add column if not exists publie_le timestamptz;
drop trigger if exists publication on public.videos;
create trigger publication before insert or update of publie, publier_le on public.videos for each row execute function public.marquer_publication();
alter table public.documents add column if not exists publier_le timestamptz, add column if not exists publie_le timestamptz;
drop trigger if exists publication on public.documents;
create trigger publication before insert or update of publie, publier_le on public.documents for each row execute function public.marquer_publication();
alter table public.notes add column if not exists publier_le timestamptz, add column if not exists publie_le timestamptz;
drop trigger if exists publication on public.notes;
create trigger publication before insert or update of publie, publier_le on public.notes for each row execute function public.marquer_publication();
alter table public.reels add column if not exists publier_le timestamptz, add column if not exists publie_le timestamptz;
drop trigger if exists publication on public.reels;
create trigger publication before insert or update of publie, publier_le on public.reels for each row execute function public.marquer_publication();

create table if not exists public.annonces_programmees (
  id            bigint generated always as identity primary key,
  titre         text not null check (char_length(titre) between 1 and 120),
  texte         text check (char_length(texte) <= 1000),
  lien          text check (lien is null or lien ~ '^(#[A-Za-z0-9_-]+|https://[^\s]+)$'),
  epingle_jours integer not null default 0 check (epingle_jours between 0 and 30),
  envoyer_le    timestamptz not null,
  cree_le       timestamptz not null default now()
);
alter table public.annonces_programmees enable row level security;
drop policy if exists "annonces programmées : admin" on public.annonces_programmees;
create policy "annonces programmées : admin" on public.annonces_programmees for all to authenticated using ((select public.est_admin())) with check ((select public.est_admin()));
revoke all on public.annonces_programmees from anon, authenticated;
grant select, insert, update, delete on public.annonces_programmees to authenticated;

create or replace function public.publier_programmes() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer := 0; k integer; a record;
begin
  if not pg_try_advisory_xact_lock(hashtext('publier_programmes')) then return 0; end if;
  update public.playlists set publie = true where not publie and publier_le <= now(); get diagnostics k = row_count; n := n + k;
  update public.videos set publie = true where not publie and publier_le <= now(); get diagnostics k = row_count; n := n + k;
  update public.documents set publie = true where not publie and publier_le <= now(); get diagnostics k = row_count; n := n + k;
  update public.notes set publie = true where not publie and publier_le <= now(); get diagnostics k = row_count; n := n + k;
  update public.reels set publie = true, date_publication = (publier_le at time zone 'Africa/Tunis')::date where not publie and publier_le <= now(); get diagnostics k = row_count; n := n + k;
  for a in delete from public.annonces_programmees where envoyer_le <= now() returning * loop
    insert into public.annonces (titre, texte, lien, epinglee_jusqua)
    values (a.titre, a.texte, a.lien, case when a.epingle_jours > 0 then now() + make_interval(days => a.epingle_jours) end);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.publier_programmes() from public, anon, authenticated;

create or replace function public.importer_flux_youtube(pl text, flux text, creer boolean default true) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  ns text[] := array[array['a', 'http://www.w3.org/2005/Atom'], array['yt', 'http://www.youtube.com/xml/schemas/2015'], array['media', 'http://search.yahoo.com/mrss/']];
  doc xml; e record; vid text; titre text; descr text; cat text; ch text[]; cible text; n integer := 0; ord integer;
begin
  select categorie_id into cat from public.playlists where id = pl;
  if cat is null then return 0; end if;
  begin doc := xmlparse(document flux); exception when others then return 0; end;
  for e in
    select x, coalesce(public.texte_xml((xpath('/a:entry/a:published/text()', x, ns))[1]), '') as pub
    from unnest(xpath('/a:feed/a:entry', doc, ns)) x order by 2
  loop
    vid := public.texte_xml((xpath('/a:entry/yt:videoId/text()', e.x, ns))[1]);
    if vid is null or vid !~ '^[A-Za-z0-9_-]{11}$' then continue; end if;
    if exists (select 1 from public.videos_versions where youtube = vid) then
      if creer then
        update public.videos set playlist_id = pl, categorie_id = cat, modifie_le = now(),
               ordre = (select coalesce(max(o.ordre), 0) + 1 from public.videos o where o.playlist_id = pl)
         where id = 'yt-' || vid and playlist_id is null;
      end if;
      continue;
    end if;
    titre := left(coalesce(public.texte_xml((xpath('/a:entry/a:title/text()', e.x, ns))[1]), 'Vidéo'), 200);
    descr := nullif(left(coalesce(public.texte_xml((xpath('/a:entry/media:group/media:description/text()', e.x, ns))[1]), ''), 4000), '');
    ch := public.reperes_lecon(titre);
    cible := null;
    if ch is not null then
      select v.id into cible
      from public.videos v join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr'
      where v.playlist_id = pl and coalesce(vv.youtube, '') = '' and public.reperes_lecon(vv.titre) = ch
      order by v.ordre limit 1;
    end if;
    if cible is not null then
      update public.videos_versions set youtube = vid, description = coalesce(description, descr) where video_id = cible and langue = 'fr';
      update public.videos set publie = publie or publier_le is null, modifie_le = now() where id = cible;
      n := n + 1;
    elsif creer then
      select coalesce(max(ordre), 0) + 1 into ord from public.videos where playlist_id = pl;
      insert into public.videos (id, playlist_id, categorie_id, ordre, publie) values ('yt-' || vid, pl, cat, ord, true) on conflict (id) do nothing;
      insert into public.videos_versions (video_id, langue, titre, description, youtube) values ('yt-' || vid, 'fr', titre, descr, vid)
        on conflict (video_id, langue) do update set youtube = excluded.youtube;
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;
revoke all on function public.importer_flux_youtube(text, text, boolean) from public, anon, authenticated;

create or replace function public.bilan_mois_chiffres(debut date, fin date) returns json
language sql stable security definer set search_path = '' as $$
  with b as (select debut::timestamp at time zone 'Africa/Tunis' as t0, fin::timestamp at time zone 'Africa/Tunis' as t1),
       adm as (select r.user_id from public.roles_utilisateurs r where r.role = 'admin')
  select json_build_object(
    'comptes',     (select count(*) from auth.users u, b where u.created_at < b.t1 and u.id not in (select user_id from adm)),
    'inscrits',    (select count(*) from auth.users u, b where u.created_at >= b.t0 and u.created_at < b.t1 and u.id not in (select user_id from adm)),
    'actifs',      (select count(distinct a.user_id) from public.activite a where a.jour >= debut and a.jour < fin and a.user_id not in (select user_id from adm)),
    'lecons',      (select count(*) from public.progression_videos p, b where p.terminee_le >= b.t0 and p.terminee_le < b.t1 and p.user_id not in (select user_id from adm)),
    'reponses',    (select count(*) from public.reponses_quiz q, b where q.cree_le >= b.t0 and q.cree_le < b.t1 and q.user_id not in (select user_id from adm)),
    'justes',      (select count(*) from public.reponses_quiz q, b where q.juste and q.cree_le >= b.t0 and q.cree_le < b.t1 and q.user_id not in (select user_id from adm)),
    'certificats', (select count(*) from public.certificats c, b where not c.revoque and c.delivre_le >= b.t0 and c.delivre_le < b.t1 and c.user_id not in (select user_id from adm)),
    'questions',   (select count(*) from public.questions q, b where q.cree_le >= b.t0 and q.cree_le < b.t1 and q.user_id not in (select user_id from adm))
  )
$$;
revoke all on function public.bilan_mois_chiffres(date, date) from public, anon, authenticated;

create or replace function public.bilan_mois(p_mois date) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  debut date := date_trunc('month', p_mois)::date;
  fin date := (date_trunc('month', p_mois) + interval '1 month')::date;
  t0 timestamptz := debut::timestamp at time zone 'Africa/Tunis';
  t1 timestamptz := fin::timestamp at time zone 'Africa/Tunis';
  dernier date := least(fin - 1, public.aujourdhui_tunis());
  adm uuid[] := array(select r.user_id from public.roles_utilisateurs r where r.role = 'admin');
  r json;
begin
  if not public.est_admin() then raise exception 'réservé à l''admin' using errcode = '42501'; end if;
  if debut > public.aujourdhui_tunis() then raise exception 'mois à venir' using errcode = '22023'; end if;
  select json_build_object(
    'debut', debut, 'fin', fin - 1, 'en_cours', fin > public.aujourdhui_tunis(),
    'suivi_depuis', (select min(a.jour) from public.activite a),
    'mois', public.bilan_mois_chiffres(debut, fin),
    'precedent', public.bilan_mois_chiffres((debut - interval '1 month')::date, debut),
    'inscriptions_jour', (select coalesce(json_agg(json_build_object('jour', d::date, 'n', (select count(*) from auth.users u where (u.created_at at time zone 'Africa/Tunis')::date = d::date and u.id <> all (adm))) order by d), '[]')
                            from generate_series(debut, dernier, interval '1 day') d),
    'actifs_jour', (select coalesce(json_agg(json_build_object('jour', d::date, 'n', (select count(*) from public.activite a where a.jour = d::date and a.user_id <> all (adm))) order by d), '[]')
                      from generate_series(debut, dernier, interval '1 day') d),
    'videos', (select coalesce(json_agg(json_build_object('titre', x.titre, 'formation', x.formation, 'n', x.n) order by x.n desc, x.titre), '[]') from (
                 select vv.titre, pl.titre as formation, count(*) n
                   from public.progression_videos p join public.videos v on v.id = p.video_id
                   join public.videos_versions vv on vv.video_id = v.id and vv.langue = 'fr' left join public.playlists pl on pl.id = v.playlist_id
                  where p.terminee_le >= t0 and p.terminee_le < t1 and p.user_id <> all (adm)
                  group by v.id, vv.titre, pl.titre order by 3 desc, 1 limit 10) x),
    'formations', (select coalesce(json_agg(json_build_object('titre', x.titre, 'apprenants', x.apprenants, 'lecons', x.lecons, 'finies', x.finies) order by x.lecons desc, x.titre), '[]') from (
                 select pl.titre, count(distinct p.user_id) apprenants, count(*) lecons,
                        (select count(*) from (
                           select p2.user_id from public.progression_videos p2 join public.videos v2 on v2.id = p2.video_id
                            where v2.playlist_id = pl.id and v2.publie and p2.user_id <> all (adm) and p2.terminee_le < t1
                            group by p2.user_id
                           having max(p2.terminee_le) >= t0 and count(*) >= (
                             select count(*) from public.videos v3 join public.videos_versions w on w.video_id = v3.id and w.langue = 'fr'
                              where v3.playlist_id = pl.id and v3.publie and (coalesce(w.youtube, '') <> '' or coalesce(w.fichier, '') <> ''))) f) finies
                   from public.progression_videos p join public.videos v on v.id = p.video_id join public.playlists pl on pl.id = v.playlist_id
                  where p.terminee_le >= t0 and p.terminee_le < t1 and p.user_id <> all (adm)
                  group by pl.id, pl.titre order by 3 desc, 1 limit 12) x),
    'certificats', (select coalesce(json_agg(json_build_object('titre', x.formation, 'n', x.n) order by x.n desc, x.formation), '[]') from (
                 select c.formation, count(*) n from public.certificats c
                  where not c.revoque and c.delivre_le >= t0 and c.delivre_le < t1 and c.user_id <> all (adm) group by 1) x),
    'sorties', json_build_object(
      'formations', (select count(*) from public.playlists x where x.publie and coalesce(x.publie_le, x.cree_le) >= t0 and coalesce(x.publie_le, x.cree_le) < t1),
      'videos', (select count(*) from public.videos x where x.publie and coalesce(x.publie_le, x.cree_le) >= t0 and coalesce(x.publie_le, x.cree_le) < t1),
      'reels', (select count(*) from public.reels x where x.publie and x.date_publication >= debut and x.date_publication < fin))
  ) into r;
  return r;
end;
$$;
revoke all on function public.bilan_mois(date) from public, anon;
grant execute on function public.bilan_mois(date) to authenticated;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('publier-programmes', '*/5 * * * *', 'select public.publier_programmes()');
  end if;
end $$;
