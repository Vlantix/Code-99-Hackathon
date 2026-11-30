-- The profile and report triggers call public.is_admin(), and RLS policies call
-- the other helpers. Those functions are revoked from public and granted only
-- to authenticated, so a trusted service-role write fails with
-- 42501 "permission denied for function is_admin" (for example when the staff
-- panel patches a profile or the AI pipeline updates a report's urgency).
grant execute on function public.is_admin() to service_role;
grant execute on function public.is_barangay_official() to service_role;
grant execute on function public.is_citizen() to service_role;
grant execute on function public.can_access_complaint(uuid) to service_role;
grant execute on function public.can_access_complaint_path(text) to service_role;
grant execute on function public.can_manage_complaint(uuid) to service_role;
grant execute on function public.can_manage_barangay(uuid) to service_role;
grant execute on function public.mark_notification_read(uuid) to service_role;

grant usage on schema public to service_role;
grant select, insert, update on public.profiles to service_role;
grant select, insert, update on public.barangays to service_role;
grant select, update on public.complaints to service_role;
