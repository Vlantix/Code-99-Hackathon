begin;

-- A table-level SELECT grant exposes reporter_id through PostgREST even when
-- the application renders an anonymous reporter name. Replace it with
-- column-level grants that omit the identifier.
revoke select on public.complaints from public, anon, authenticated;
revoke select (reporter_id) on public.complaints from authenticated;
grant select, insert, update, delete on public.complaints to service_role;
grant select (
  id,
  title,
  description,
  category,
  priority,
  status,
  address,
  latitude,
  longitude,
  barangay,
  barangay_id,
  assigned_department_id,
  assigned_to,
  duplicate_of,
  ai_analysis,
  created_at,
  updated_at,
  resolved_at
) on public.complaints to authenticated;

-- Return reporter IDs only to the report owner or staff authorized to manage
-- that report. This lets the app show "My reports" and staff names without
-- exposing the identifier through direct table reads.
create or replace function public.visible_reporter_ids(target_report_ids uuid[])
returns table (report_id uuid, reporter_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select complaints.id, complaints.reporter_id
  from public.complaints
  where complaints.id = any(coalesce(target_report_ids, array[]::uuid[]))
    and public.can_access_complaint(complaints.id)
    and (
      complaints.reporter_id = (select auth.uid())
      or public.can_manage_complaint(complaints.id)
    );
$$;

revoke all on function public.visible_reporter_ids(uuid[]) from public, anon;
grant execute on function public.visible_reporter_ids(uuid[]) to authenticated;

commit;
