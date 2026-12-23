do $$
declare f record; t text;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('reunions-perdues'); end if;
  foreach t in array array['reunions', 'reunion_membres', 'reunion_signaux'] loop
    if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then execute format('alter publication supabase_realtime drop table public.%I', t); end if;
  end loop;
  drop table if exists public.reunion_signaux, public.reunion_presence, public.reunion_membres, public.reunions;
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'reunion\_%' or p.proname = 'reunions_nettoyer') loop
    execute format('drop function %s', f.sig);
  end loop;
end $$;
select 'Réunions retirées.' as annulation;
