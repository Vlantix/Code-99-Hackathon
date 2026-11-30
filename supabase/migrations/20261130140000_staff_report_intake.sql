-- Staff intake: an officer or administrator may record a report themselves,
-- either for a walk-in resident or to seed the triage demo ("Simulate Report").
--
-- The restrictive citizenship-only insert policy is replaced so staff inserts
-- are possible, but the boundary stays tight: the row must be attributed to the
-- signed-in staff account, must start as 'pending' so triage still decides
-- urgency and dispatch, and the barangay must be one the account manages.
-- Citizens keep exactly the rule they had before.
--
-- Restrictive policies are ANDed together, so a single leftover restrictive
-- insert policy (for example an earlier "Only citizens can create reports")
-- keeps blocking staff even after this file has been applied. The loop clears
-- every restrictive INSERT policy on public.complaints before recreating it,
-- which makes this migration safe to run again and repairs half-applied runs.

do $$
declare stale record;
begin
  for stale in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'complaints'
      and cmd = 'INSERT'
      and permissive = 'RESTRICTIVE'
  loop
    execute format('drop policy %I on public.complaints', stale.policyname);
  end loop;
end $$;

create policy "Citizens and staff can create reports"
  on public.complaints as restrictive
  for insert to authenticated
  with check (
    public.is_citizen()
    or public.can_manage_barangay(barangay_id)
  );

drop policy if exists "Staff record reports for their barangay" on public.complaints;

create policy "Staff record reports for their barangay"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and public.can_manage_barangay(barangay_id)
  );
