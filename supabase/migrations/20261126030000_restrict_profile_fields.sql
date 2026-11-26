begin;

-- The original trigger protected only role and staff assignments. RLS allows
-- users to update any of their own profile columns, so also lock down the
-- legacy staff-only text fields. Users may still edit their name and avatar.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (
    new.role is distinct from old.role
    or new.department_id is distinct from old.department_id
    or new.barangay_id is distinct from old.barangay_id
    or new.department_name is distinct from old.department_name
    or new.barangay is distinct from old.barangay
  )
  and (select auth.uid()) is not null
  and not public.is_admin()
  then
    raise exception 'Only an administrator can change roles or staff assignments';
  end if;
  return new;
end;
$$;

commit;
