\set ON_ERROR_STOP 1
begin;
create function public.zz_echoue(q text, attendu text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return sqlstate = attendu or position(attendu in sqlerrm) > 0; end $$;
grant execute on function public.zz_echoue(text, text) to anon, authenticated;
insert into auth.users (id, email, raw_user_meta_data) values ('81818181-0000-4000-8000-000000000081', 'f81@test.local', '{"nom":"Fondateur"}'), ('82828282-0000-4000-8000-000000000082', 'e82@test.local', '{"nom":"Eleve"}');
insert into public.roles_utilisateurs (user_id, role) values ('81818181-0000-4000-8000-000000000081', 'admin');
set local role anon;
do $$ begin
  perform public.nfc_compter('puce', 'ouverture'); perform public.nfc_compter('puce', 'ouverture'); perform public.nfc_compter('qr', 'ouverture');
  perform public.nfc_compter('<b>x</b>', 'instagram'); perform public.nfc_compter(null, 'ouverture');
  perform public.nfc_compter('puce', 'inconnue'); perform public.nfc_compter('puce', null);
  raise notice 'OK  compteur : un visiteur peut compter';
  if not public.zz_echoue('select * from public.nfc_compteur', '42501') or not public.zz_echoue('update public.nfc_compteur set n = 0', '42501') or not public.zz_echoue('select public.nfc_stats()', '42501') then raise exception 'ÉCHEC : visiteur'; end if;
  raise notice 'OK  compteur : un visiteur ne lit et ne modifie rien';
end $$;
reset role;
do $$ begin
  if (select sum(n) from public.nfc_compteur) <> 5 or exists (select 1 from public.nfc_compteur where source not in ('puce', 'qr', 'lien') or action not in ('ouverture', 'instagram')) then raise exception 'ÉCHEC : valeurs'; end if;
  raise notice 'OK  compteur : les valeurs inconnues sont écartées';
end $$;
set local role authenticated; set local request.jwt.claim.sub = '82828282-0000-4000-8000-000000000082';
do $$ begin
  if not public.zz_echoue('select public.nfc_stats()', '42501') or not public.zz_echoue('select * from public.nfc_compteur', '42501') then raise exception 'ÉCHEC : étudiant'; end if;
  raise notice 'OK  compteur : refusé à un étudiant';
end $$;
set local request.jwt.claim.sub = '81818181-0000-4000-8000-000000000081';
do $$ declare s json := public.nfc_stats(); begin
  if (s ->> 'aujourdhui')::int <> 4 or (s ->> 'semaine')::int <> 4 or (s ->> 'total')::int <> 4 or json_array_length(s -> 'jours') <> 30 or (s -> 'jours' -> 29 ->> 'n')::int <> 4
    or (s -> 'actions' ->> 'instagram')::int <> 1 or (s -> 'sources' ->> 'puce')::int <> 2 or (s -> 'sources' ->> 'lien')::int <> 1 then raise exception 'ÉCHEC : totaux %', s; end if;
  raise notice 'OK  compteur : le fondateur lit les totaux';
end $$;
rollback;
