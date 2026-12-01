-- Staff intake: an officer or administrator may record a report themselves,
-- either for a walk-in resident or to seed the triage demo ("Simulate Report").
--
-- Insert access on public.complaints is rebuilt from scratch, because the live
-- database can drift from these migrations (a dropped residents' policy, or an
-- older citizenship-only restrictive policy left behind). Restrictive policies
-- are ANDed together and permissive ones are ORed, so a single stale policy is
-- enough to block every non-admin insert.
--
-- Resulting rules:
--   * residents (citizens) may file their own routine 'pending' report in an
--     active barangay;
--   * an officer may only file for themselves, as 'pending', inside a barangay
--     they manage;
--   * admins keep full access.
-- Safe to run repeatedly.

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

-- Permissive: what a resident may submit. Triage still sets urgency later,
-- so a new row must look untouched.
create policy "Users submit reports in an active barangay"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and priority = 'normal'
    and assigned_department_id is null
    and assigned_to is null
    and resolved_at is null
    and barangay_id is not null
    and exists (
      select 1 from public.barangays
      where barangays.id = complaints.barangay_id
        and barangays.is_active
    )
  );

-- Permissive: staff intake, scoped to a barangay the caller manages.
create policy "Staff record reports for their barangay"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and public.can_manage_barangay(barangay_id)
  );

-- Restrictive: replaces the citizenship-only rule, but keeps its boundary.
create policy "Citizens and staff can create reports"
  on public.complaints as restrictive
  for insert to authenticated
  with check (
    public.is_citizen()
    or public.can_manage_barangay(barangay_id)
  );
