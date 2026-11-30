-- Staff intake: an officer or administrator may record a report themselves,
-- either for a walk-in resident or to seed the triage demo ("Simulate Report").
--
-- The restrictive citizenship-only insert policy is replaced so staff inserts
-- are possible, but the boundary stays tight: the row must be attributed to the
-- signed-in staff account, must start as 'pending' so triage still decides
-- urgency and dispatch, and the barangay must be one the account manages.
-- Citizens keep exactly the rule they had before.

drop policy if exists "Only citizens can create reports" on public.complaints;

create policy "Citizens and staff can create reports"
  on public.complaints as restrictive
  for insert to authenticated
  with check (
    public.is_citizen()
    or public.can_manage_barangay(barangay_id)
  );

create policy "Staff record reports for their barangay"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and public.can_manage_barangay(barangay_id)
  );
