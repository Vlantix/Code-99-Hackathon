begin;

alter table public.identity_verifications
  add column id_storage_path text,
  add column selfie_storage_path text,
  add column similarity numeric check (similarity is null or similarity between 0 and 100),
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references public.profiles (id) on delete set null;

alter table public.identity_verifications
  alter column face_checked_at drop not null,
  alter column face_checked_at drop default;

alter table public.identity_verifications
  drop constraint identity_verifications_status_check;
alter table public.identity_verifications
  add constraint identity_verifications_status_check
  check (status in (
    'pending_admin_review',
    'face_match_passed',
    'face_match_failed',
    'verified',
    'rejected',
    'needs_resubmission'
  ));

-- Earlier face checks did not retain files for administrator review. Ask those
-- users to submit again so an administrator can inspect the document.
update public.identity_verifications
set status = 'needs_resubmission',
    similarity = null,
    face_checked_at = null,
    updated_at = now()
where status in ('face_match_passed', 'face_match_failed');

comment on table public.identity_verifications is
  'Private identity details and review outcome. ID and selfie images live in the private identity-verification storage bucket until an administrator decides; images are then deleted.';

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'identity-verification',
  'identity-verification',
  false,
  10485760,
  array['image/jpeg', 'image/png']::text[]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- No authenticated storage policies are created for this bucket. Users submit
-- through an authenticated server route; only the server's service-role key
-- can write images or mint short-lived review URLs for an administrator.

commit;
