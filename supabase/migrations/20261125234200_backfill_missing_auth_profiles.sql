begin;

insert into public.profiles (id, full_name, barangay, barangay_id)
select
  auth_users.id,
  coalesce(
    nullif(left(btrim(auth_users.raw_user_meta_data ->> 'full_name'), 120), ''),
    nullif(left(split_part(coalesce(auth_users.email, ''), '@', 1), 120), ''),
    'CivicLink resident'
  ),
  requested_barangay.name,
  requested_barangay.id
from auth.users as auth_users
left join public.profiles as existing_profiles
  on existing_profiles.id = auth_users.id
left join public.barangays as requested_barangay
  on requested_barangay.name =
    nullif(btrim(auth_users.raw_user_meta_data ->> 'barangay'), '')
where existing_profiles.id is null
on conflict (id) do nothing;

commit;
