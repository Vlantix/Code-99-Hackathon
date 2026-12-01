-- Repair report intake end to end.
--
-- Two independent faults on the live database made every non-admin report fail
-- with 42501:
--
--   1. The INSERT policies on public.complaints rejected routine citizen and
--      staff rows ("new row violates row-level security policy for table
--      complaints"), even when the Row Check matched every documented
--      condition. The verification of "this barangay exists and is active" ran
--      inside the policy's own RLS view of public.barangays, so it could fail
--      for a caller who simply cannot read that row the way the policy expects.
--   2. service_role had SELECT and UPDATE but no INSERT grant on
--      public.complaints or public.complaint_images ("permission denied for
--      table complaints"), so the server-side fallback used by /api/reports and
--      /api/reports/simulate could not write either.
--
-- Both are fixed here. Safe to run repeatedly.

grant usage on schema public to service_role;

grant select, insert, update, delete on public.complaints to service_role;
grant select, insert, update, delete on public.complaint_images to service_role;

-- Check for an active barangay without depending on the caller's RLS view of
-- public.barangays. SECURITY DEFINER, so it only ever answers yes/no.
create or replace function public.is_active_barangay(target_barangay_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.barangays
    where barangays.id = target_barangay_id
      and barangays.is_active
  );
$$;

grant execute on function public.is_active_barangay(uuid)
  to authenticated, service_role;

-- Rebuild every INSERT policy from scratch, so a stale or half-applied policy
-- cannot keep blocking writes.
do $$
declare stale record;
begin
  for stale in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'complaints'
      and cmd = 'INSERT'
  loop
    execute format('drop policy %I on public.complaints', stale.policyname);
  end loop;
end $$;

-- Permissive: a resident files their own routine pending report.
create policy "Users submit reports in an active barangay"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and priority = 'normal'
    and assigned_department_id is null
    and assigned_to is null
    and resolved_at is null
    and public.is_active_barangay(barangay_id)
  );

-- Permissive: staff intake, scoped to a barangay the caller manages.
create policy "Staff record reports for their barangay"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and public.can_manage_barangay(barangay_id)
  );

-- Restrictive: only citizens and staff of that barangay may create reports.
create policy "Citizens and staff can create reports"
  on public.complaints as restrictive
  for insert to authenticated
  with check (
    public.is_citizen()
    or public.can_manage_barangay(barangay_id)
  );
