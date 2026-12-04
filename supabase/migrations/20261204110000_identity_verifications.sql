begin;

-- Keep identity details and face-match state separate from profiles, whose
-- rows are readable by all signed-in members. Raw document and selfie images
-- are processed in memory and are not stored by the application.
create table public.identity_verifications (
  user_id uuid primary key references auth.users (id) on delete cascade,
  legal_name text not null check (char_length(legal_name) between 2 and 120),
  phone_number text not null check (char_length(phone_number) between 10 and 16),
  date_of_birth date not null check (date_of_birth < current_date),
  document_type text not null check (char_length(document_type) between 2 and 80),
  status text not null default 'face_match_failed'
    check (status in ('face_match_passed', 'face_match_failed')),
  consented_at timestamptz not null default now(),
  face_checked_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.identity_verifications enable row level security;

create policy "Members can read their own identity check status"
  on public.identity_verifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Administrators can read identity check submissions"
  on public.identity_verifications for select to authenticated
  using (public.is_admin());

revoke all on public.identity_verifications from anon, authenticated;
grant select on public.identity_verifications to authenticated;
grant all on public.identity_verifications to service_role;

commit;
