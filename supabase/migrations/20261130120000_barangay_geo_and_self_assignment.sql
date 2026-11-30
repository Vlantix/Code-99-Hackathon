begin;

-- 1. Barangays need coordinates before the app can pick the nearest one.
alter table public.barangays
  add column if not exists latitude double precision;
alter table public.barangays
  add column if not exists longitude double precision;

alter table public.barangays
  drop constraint if exists barangay_coordinates_are_paired;
alter table public.barangays
  add constraint barangay_coordinates_are_paired
  check ((latitude is null) = (longitude is null));

alter table public.barangays
  drop constraint if exists barangays_latitude_range;
alter table public.barangays
  add constraint barangays_latitude_range
  check (latitude is null or latitude between -90 and 90);

alter table public.barangays
  drop constraint if exists barangays_longitude_range;
alter table public.barangays
  add constraint barangays_longitude_range
  check (longitude is null or longitude between -180 and 180);

-- 2. Public sign-up must list active barangays, so allow anonymous reads of
--    active rows only. Inactive barangays stay hidden.
drop policy if exists "Anyone can read active barangays" on public.barangays;
create policy "Anyone can read active barangays"
  on public.barangays for select to anon
  using (is_active);

-- 3. Residents may choose their own barangay (it is a statement of residence,
--    not a privilege). Staff assignments stay administrator-only, and the
--    target barangay must exist and be active.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  changing_barangay boolean := new.barangay_id is distinct from old.barangay_id;
begin
  if (select auth.uid()) is null or public.is_admin() then
    return new;
  end if;

  if (
    new.role is distinct from old.role
    or new.department_id is distinct from old.department_id
    or new.department_name is distinct from old.department_name
    or new.barangay is distinct from old.barangay
  ) then
    raise exception 'Only an administrator can change roles or staff assignments';
  end if;

  if changing_barangay then
    if old.role <> 'citizen' then
      raise exception 'Only an administrator can change a staff barangay assignment';
    end if;

    if not exists (
      select 1
      from public.barangays
      where id = new.barangay_id
        and is_active
    ) then
      raise exception 'Choose an active barangay';
    end if;
  end if;

  return new;
end;
$$;

-- 4. New sign-ups can carry a barangay_id from the sign-up form. Unknown or
--    inactive ids are ignored instead of failing account creation.
create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested_barangay_id uuid;
  requested_barangay_name text;
begin
  select b.id, b.name
  into requested_barangay_id, requested_barangay_name
  from public.barangays b
  where b.is_active
    and b.id::text = nullif(btrim(new.raw_user_meta_data ->> 'barangay_id'), '')
  limit 1;

  insert into public.profiles (id, full_name, barangay, barangay_id)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'CivicLink resident'
    ),
    coalesce(
      requested_barangay_name,
      nullif(btrim(new.raw_user_meta_data ->> 'barangay'), '')
    ),
    requested_barangay_id
  );

  return new;
end;
$$;

commit;
