begin;

-- Grant DELETE on barangays to service role so admin scripts can clean up
-- pre-typed barangays and re-seed from the national directory.
grant delete on public.barangays to service_role;

commit;
