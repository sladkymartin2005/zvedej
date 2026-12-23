-- Role a rozšíření, které má každý projekt Supabase, ale běžný PostgreSQL ne.
-- Jen pro zkušební obnovu zálohy. Do projektu Supabase se nikdy nespouští.
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role', 'authenticator', 'dashboard_user', 'pgbouncer',
    'supabase_admin', 'supabase_auth_admin', 'supabase_storage_admin', 'supabase_functions_admin', 'supabase_realtime_admin',
    'supabase_replication_admin', 'supabase_read_only_user', 'supabase_etl_admin', 'supabase_privileged_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop;
end $$;
create schema extensions;
create extension "uuid-ossp" schema extensions;
create extension pgcrypto schema extensions;
create extension unaccent schema extensions;
create extension pg_trgm schema public;
