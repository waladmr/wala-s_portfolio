do $$
declare t text;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then perform cron.unschedule('appels-perdus'); end if;
  foreach t in array array['appels', 'appel_signaux'] loop
    if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime drop table public.%I', t);
    end if;
  end loop;
end $$;
drop function if exists public.serveurs_appel(uuid), public.envoyer_signal(uuid, jsonb), public.battre_appel(uuid), public.finir_appel(uuid),
  public.repondre_appel(uuid, boolean), public.appeler(uuid, boolean), public.clore_appels_perdus(), public.clore_appel(uuid, text);
drop table if exists public.appel_signaux, public.appels;
select 'Appels retirés. Les lignes « appel » déjà écrites dans les conversations restent.' as annulation;
