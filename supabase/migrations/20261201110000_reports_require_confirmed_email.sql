-- Only email-confirmed citizens may file a report.
--
-- Worth knowing before copying the one-liner from the brief: Supabase access
-- tokens do NOT carry an "email_confirmed_at" claim. The payload is iss, aud,
-- exp, iat, sub, role, aal, session_id, email, phone and is_anonymous, plus
-- optional jti, nbf, app_metadata, user_metadata and amr (see Supabase's JWT
-- Claims Reference). A policy written as
--
--   (auth.jwt() ->> 'email_confirmed_at') is not null
--
-- therefore evaluates to NULL for every caller and silently blocks every
-- insert, including from confirmed users. The authoritative timestamp lives on
-- auth.users, which this helper reads with definer rights and reduces to a
-- boolean so no user data leaks through the function.
--
-- This app's reports table is public.complaints (see the existing INSERT
-- policies in 20261201090000_report_insert_grants.sql). Swap the table name if
-- you rename it.

create or replace function public.is_email_confirmed()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (
      select users.email_confirmed_at is not null
      from auth.users
      where users.id = (select auth.uid())
    ),
    false
  );
$$;

revoke all on function public.is_email_confirmed() from public, anon;
grant execute on function public.is_email_confirmed() to authenticated, service_role;

-- Restrictive, so it stacks on top of the existing INSERT policies instead of
-- replacing the citizen/barangay checks they already enforce.
drop policy if exists "Only email-confirmed users can create reports"
  on public.complaints;

create policy "Only email-confirmed users can create reports"
  on public.complaints as restrictive
  for insert to authenticated
  with check (public.is_email_confirmed());
