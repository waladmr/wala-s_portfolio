create table if not exists public.nfc_compteur (
  jour date not null,
  source text not null,
  action text not null,
  n integer not null default 0,
  primary key (jour, source, action)
);
alter table public.nfc_compteur enable row level security;
revoke all on table public.nfc_compteur from public, anon, authenticated;

create or replace function public.nfc_compter(p_source text, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_action is null or p_action not in ('ouverture', 'academy', 'application', 'instagram', 'tiktok', 'email', 'appel', 'contact', 'portfolio', 'engrenages') then return; end if;
  insert into public.nfc_compteur as c (jour, source, action, n)
  values ((now() at time zone 'Africa/Tunis')::date, case when p_source in ('puce', 'qr', 'carte', 'affiche') then p_source else 'lien' end, p_action, 1)
  on conflict (jour, source, action) do update set n = c.n + 1 where c.n < 100000;
end;
$$;

create or replace function public.nfc_stats() returns json
language plpgsql stable security definer set search_path = '' as $$
declare j date := (now() at time zone 'Africa/Tunis')::date;
begin
  if not coalesce(public.est_admin(), false) then raise exception 'YA:droits' using errcode = '42501'; end if;
  return json_build_object(
    'aujourdhui', (select coalesce(sum(n), 0) from public.nfc_compteur where action = 'ouverture' and jour = j),
    'semaine', (select coalesce(sum(n), 0) from public.nfc_compteur where action = 'ouverture' and jour > j - 7),
    'total', (select coalesce(sum(n), 0) from public.nfc_compteur where action = 'ouverture'),
    'jours', (select json_agg(json_build_object('jour', d.jour::date, 'n', (select coalesce(sum(c.n), 0) from public.nfc_compteur c where c.action = 'ouverture' and c.jour = d.jour::date)) order by d.jour) from generate_series((j - 29)::timestamp, j::timestamp, interval '1 day') as d(jour)),
    'actions', (select coalesce(json_object_agg(a.action, a.n), '{}'::json) from (select action, sum(n) as n from public.nfc_compteur where action <> 'ouverture' group by action) a),
    'sources', (select coalesce(json_object_agg(s.source, s.n), '{}'::json) from (select source, sum(n) as n from public.nfc_compteur where action = 'ouverture' group by source) s));
end;
$$;

revoke all on function public.nfc_compter(text, text), public.nfc_stats() from public, anon, authenticated;
grant execute on function public.nfc_compter(text, text) to anon, authenticated;
grant execute on function public.nfc_stats() to authenticated;

select 'ok' as compteur;
