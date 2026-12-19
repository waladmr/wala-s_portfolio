do $$
declare
  t record; p record;
  lecture text; ecriture text; nom_lecture text; n integer;
begin
  perform set_config('search_path', '', true);

  for t in
    with x as (
      select tablename, policyname, unnest(case when cmd = 'ALL' then array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] else array[cmd] end) c
      from pg_policies where schemaname = 'public' and permissive = 'PERMISSIVE' and roles = '{authenticated}'
    )
    select tablename from x where c = 'SELECT' group by tablename having count(*) > 1 order by 1
  loop
    lecture := null; nom_lecture := null; n := 0;
    for p in select * from pg_policies where schemaname = 'public' and tablename = t.tablename and permissive = 'PERMISSIVE'
               and roles = '{authenticated}' and cmd in ('SELECT', 'ALL') order by (cmd = 'SELECT') desc, policyname loop
      lecture := case when lecture is null then '(' || coalesce(p.qual, 'true') || ')' else lecture || ' or (' || coalesce(p.qual, 'true') || ')' end;
      if nom_lecture is null and p.cmd = 'SELECT' then nom_lecture := p.policyname; end if;
      if p.cmd = 'ALL' then
        execute format('drop policy if exists %I on public.%I', p.policyname || ' (ajout)', t.tablename);
        execute format('create policy %I on public.%I for insert to authenticated with check (%s)', p.policyname || ' (ajout)', t.tablename, coalesce(p.with_check, p.qual, 'true'));
        execute format('drop policy if exists %I on public.%I', p.policyname || ' (modification)', t.tablename);
        execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', p.policyname || ' (modification)', t.tablename, coalesce(p.qual, 'true'), coalesce(p.with_check, p.qual, 'true'));
        execute format('drop policy if exists %I on public.%I', p.policyname || ' (suppression)', t.tablename);
        execute format('create policy %I on public.%I for delete to authenticated using (%s)', p.policyname || ' (suppression)', t.tablename, coalesce(p.qual, 'true'));
      end if;
      execute format('drop policy %I on public.%I', p.policyname, t.tablename);
      n := n + 1;
    end loop;
    execute format('create policy %I on public.%I for select to authenticated using (%s)', coalesce(nom_lecture, t.tablename || ' : lecture'), t.tablename, lecture);
    raise notice '% : % règles de lecture fusionnées', t.tablename, n;
  end loop;

  for t in
    select tablename, cmd from pg_policies where schemaname = 'public' and permissive = 'PERMISSIVE' and roles = '{authenticated}'
      and cmd in ('INSERT', 'UPDATE', 'DELETE') group by tablename, cmd having count(*) > 1 order by 1, 2
  loop
    lecture := null; nom_lecture := null; ecriture := null;
    for p in select * from pg_policies where schemaname = 'public' and tablename = t.tablename and cmd = t.cmd
               and permissive = 'PERMISSIVE' and roles = '{authenticated}' order by policyname loop
      if p.qual is not null then lecture := coalesce(lecture || ' or ', '') || '(' || p.qual || ')'; end if;
      if p.with_check is not null then ecriture := coalesce(ecriture || ' or ', '') || '(' || p.with_check || ')'; end if;
      nom_lecture := coalesce(nom_lecture, p.policyname);
      execute format('drop policy %I on public.%I', p.policyname, t.tablename);
    end loop;
    execute format('create policy %I on public.%I for %s to authenticated', nom_lecture, t.tablename, lower(t.cmd))
      || case when lecture is not null then ' using (' || lecture || ')' else '' end
      || case when ecriture is not null then ' with check (' || ecriture || ')' else '' end;
    raise notice '% : règles % fusionnées', t.tablename, lower(t.cmd);
  end loop;

  for p in select * from pg_policies where schemaname = 'public' loop
    if coalesce(p.qual, '') ~ '(?<!SELECT )(auth\.uid\(\)|public\.est_admin\(\))' then
      execute format('alter policy %I on public.%I using (%s)', p.policyname, p.tablename,
        regexp_replace(p.qual, '(?<!SELECT )(auth\.uid\(\)|public\.est_admin\(\))', '(select \1)', 'g'));
    end if;
    if coalesce(p.with_check, '') ~ '(?<!SELECT )(auth\.uid\(\)|public\.est_admin\(\))' then
      execute format('alter policy %I on public.%I with check (%s)', p.policyname, p.tablename,
        regexp_replace(p.with_check, '(?<!SELECT )(auth\.uid\(\)|public\.est_admin\(\))', '(select \1)', 'g'));
    end if;
  end loop;
end $$;

select
  (select count(*) from pg_policies where schemaname = 'public'
     and (coalesce(qual, '') || coalesce(with_check, '')) ~ '(?<!SELECT )(auth\.uid\(\)|est_admin\(\))') as regles_a_reevaluer,
  (select count(*) from (
     select tablename, c from (select tablename, unnest(case when cmd = 'ALL' then array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] else array[cmd] end) c, unnest(roles) r
       from pg_policies where schemaname = 'public' and permissive = 'PERMISSIVE') x
     group by tablename, r, c having count(*) > 1) y) as chevauchements;
