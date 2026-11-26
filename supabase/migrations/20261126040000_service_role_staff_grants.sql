-- Optional. The admin APIs now use the signed-in administrator's RLS-scoped
-- client for all database reads and writes; service_role is only used for
-- Supabase Auth admin operations. Keep this migration only if other trusted
-- server code still needs service_role table access. Projects with tightened
-- default privileges otherwise need explicit grants, or PostgREST returns
-- 42501 ("permission denied for table profiles").
grant usage on schema public to service_role;

grant select, insert, update on public.profiles to service_role;
grant select, insert, update on public.barangays to service_role;
