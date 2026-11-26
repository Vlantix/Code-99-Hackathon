begin;

create table public.barangays (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 120),
  city text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column barangay_id uuid references public.barangays (id) on delete set null;
alter table public.complaints
  add column barangay_id uuid references public.barangays (id) on delete set null;
alter table public.announcements
  add column barangay_id uuid references public.barangays (id) on delete set null;

insert into public.barangays (name)
select distinct btrim(value)
from (
  select barangay as value from public.profiles
  union all
  select barangay as value from public.complaints
) existing_barangays
where nullif(btrim(value), '') is not null
on conflict (name) do nothing;

update public.profiles
set barangay_id = barangays.id
from public.barangays
where profiles.barangay_id is null
  and nullif(btrim(profiles.barangay), '') = barangays.name;

update public.complaints
set barangay_id = barangays.id
from public.barangays
where complaints.barangay_id is null
  and nullif(btrim(complaints.barangay), '') = barangays.name;

create index profiles_barangay_role_idx
  on public.profiles (barangay_id, role);
create index complaints_barangay_created_idx
  on public.complaints (barangay_id, created_at desc);
create index announcements_barangay_published_idx
  on public.announcements (barangay_id, published_at desc);

drop policy if exists "Profiles are visible to signed-in users" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Signed-in users can read departments" on public.departments;
drop policy if exists "Administrators manage departments" on public.departments;
drop policy if exists "Signed-in users can read community reports" on public.complaints;
drop policy if exists "Residents create their own pending reports" on public.complaints;
drop policy if exists "Officials manage reports" on public.complaints;
drop policy if exists "Owners can remove pending reports" on public.complaints;
drop policy if exists "Administrators can remove reports" on public.complaints;
drop policy if exists "Signed-in users can view report evidence" on public.complaint_images;
drop policy if exists "Report owners attach their own evidence" on public.complaint_images;
drop policy if exists "Uploaders remove their own evidence" on public.complaint_images;
drop policy if exists "Signed-in users can read report comments" on public.complaint_comments;
drop policy if exists "Users comment as themselves" on public.complaint_comments;
drop policy if exists "Authors remove their comments" on public.complaint_comments;
drop policy if exists "Users read public report updates" on public.complaint_updates;
drop policy if exists "Officials publish report updates" on public.complaint_updates;
drop policy if exists "Signed-in users can read report votes" on public.complaint_votes;
drop policy if exists "Users vote once per report" on public.complaint_votes;
drop policy if exists "Users remove their own report vote" on public.complaint_votes;
drop policy if exists "Signed-in users can read community posts" on public.community_posts;
drop policy if exists "Users create their own community posts" on public.community_posts;
drop policy if exists "Authors edit their own community posts" on public.community_posts;
drop policy if exists "Authors remove their own community posts" on public.community_posts;
drop policy if exists "Signed-in users can view community post images" on public.community_post_images;
drop policy if exists "Post authors attach their own images" on public.community_post_images;
drop policy if exists "Authors remove their community post images" on public.community_post_images;
drop policy if exists "Signed-in users can read post comments" on public.community_post_comments;
drop policy if exists "Users comment on posts as themselves" on public.community_post_comments;
drop policy if exists "Authors remove their post comments" on public.community_post_comments;
drop policy if exists "Signed-in users can read post likes" on public.community_post_likes;
drop policy if exists "Users like posts as themselves" on public.community_post_likes;
drop policy if exists "Users remove their own post likes" on public.community_post_likes;
drop policy if exists "Users can read published announcements" on public.announcements;
drop policy if exists "Officials publish announcements" on public.announcements;
drop policy if exists "Officials update announcements" on public.announcements;
drop policy if exists "Officials remove announcements" on public.announcements;
drop policy if exists "Users read their own notifications" on public.notifications;
drop policy if exists "Signed-in users can view complaint evidence" on storage.objects;
drop policy if exists "Users upload evidence into their own folder" on storage.objects;
drop policy if exists "Users delete evidence from their own folder" on storage.objects;
drop policy if exists "Signed-in users can view community media" on storage.objects;
drop policy if exists "Users upload community media into their own folder" on storage.objects;
drop policy if exists "Users delete community media from their own folder" on storage.objects;

drop trigger if exists auth_user_create_profile on auth.users;
drop trigger if exists profiles_protect_role on public.profiles;
drop function if exists public.create_profile_for_new_user();
drop function if exists public.protect_profile_role();
drop function if exists public.can_manage_department(uuid);
drop function if exists public.can_manage_report(uuid);
drop function if exists public.is_government_user();
drop function if exists public.is_admin();

alter table public.profiles alter column requested_role drop default;
alter table public.profiles drop column requested_role;
drop type public.requested_user_role;

alter table public.profiles alter column role drop default;
create type public.user_role_next as enum (
  'citizen',
  'barangay_official',
  'admin'
);
alter table public.profiles
  alter column role type public.user_role_next
  using (
    case
      when role::text = 'government' and barangay_id is not null
        then 'barangay_official'
      when role::text = 'government'
        then 'citizen'
      else role::text
    end
  )::public.user_role_next;
drop type public.user_role;
alter type public.user_role_next rename to user_role;
alter table public.profiles alter column role set default 'citizen';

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
    )
    and (select auth.uid()) is not null
    and not public.is_admin()
  then
    raise exception 'Only an administrator can change roles or staff assignments';
  end if;
  return new;
end;
$$;
create trigger profiles_protect_role
before update on public.profiles
for each row execute function public.protect_profile_role();

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, barangay)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'CivicLink resident'
    ),
    nullif(btrim(new.raw_user_meta_data ->> 'barangay'), '')
  );
  return new;
end;
$$;
create trigger auth_user_create_profile
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function public.is_barangay_official()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'barangay_official'
  );
$$;

create function public.can_access_complaint(target_complaint_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin() or exists (
    select 1
    from public.complaints
    join public.profiles on profiles.id = (select auth.uid())
    where complaints.id = target_complaint_id
      and (
        profiles.role = 'citizen'
        or complaints.reporter_id = profiles.id
        or (
          profiles.role = 'barangay_official'
          and profiles.barangay_id is not null
          and complaints.barangay_id = profiles.barangay_id
        )
      )
  );
$$;

create function public.can_access_complaint_path(target_complaint_id text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.complaints
    where complaints.id::text = target_complaint_id
      and public.can_access_complaint(complaints.id)
  );
$$;

create function public.can_manage_complaint(target_complaint_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin() or exists (
    select 1
    from public.complaints
    join public.profiles on profiles.id = (select auth.uid())
    where complaints.id = target_complaint_id
      and profiles.role = 'barangay_official'
      and profiles.barangay_id is not null
      and complaints.barangay_id = profiles.barangay_id
  );
$$;

create function public.can_manage_barangay(target_barangay_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin() or exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and role = 'barangay_official'
      and barangay_id = target_barangay_id
      and barangay_id is not null
  );
$$;

create or replace function public.mark_notification_read(notification_id uuid)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.notifications
  set read_at = now()
  where id = notification_id
    and recipient_id = (select auth.uid())
    and read_at is null;
$$;

alter table public.barangays enable row level security;

create policy "Profiles are visible to signed-in users"
  on public.profiles for select to authenticated using (true);
create policy "Users update their own non-privileged profile fields"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy "Admins have full profile access"
  on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Signed-in users can read departments"
  on public.departments for select to authenticated using (true);
create policy "Admins have full department access"
  on public.departments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Signed-in users can read active barangays"
  on public.barangays for select to authenticated
  using (is_active or public.is_admin());
create policy "Admins have full barangay access"
  on public.barangays for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Users read reports allowed for their role and barangay"
  on public.complaints for select to authenticated
  using (public.can_access_complaint(id));
create policy "Users submit reports in an active barangay"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and priority = 'normal'
    and assigned_department_id is null
    and assigned_to is null
    and resolved_at is null
    and barangay_id is not null
    and exists (
      select 1 from public.barangays
      where barangays.id = complaints.barangay_id
        and barangays.is_active
    )
  );
create policy "Barangay officials manage reports in their barangay"
  on public.complaints for update to authenticated
  using (public.can_manage_complaint(id))
  with check (
    public.is_admin()
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'barangay_official'
        and profiles.barangay_id = complaints.barangay_id
    )
  );
create policy "Owners remove pending reports without evidence"
  on public.complaints for delete to authenticated
  using (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and not exists (
      select 1 from public.complaint_images
      where complaint_images.complaint_id = complaints.id
    )
  );
create policy "Admins have full report access"
  on public.complaints for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Users read evidence for accessible reports"
  on public.complaint_images for select to authenticated
  using (
    uploaded_by = (select auth.uid())
    or public.can_access_complaint(complaint_id)
  );
create policy "Report owners attach their own evidence"
  on public.complaint_images for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and exists (
      select 1 from public.complaints
      where complaints.id = complaint_id
        and complaints.reporter_id = (select auth.uid())
    )
  );
create policy "Uploaders remove their own evidence"
  on public.complaint_images for delete to authenticated
  using (uploaded_by = (select auth.uid()));
create policy "Admins have full report evidence access"
  on public.complaint_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Users read comments for accessible reports"
  on public.complaint_comments for select to authenticated
  using (public.can_access_complaint(complaint_id));
create policy "Users comment on accessible reports as themselves"
  on public.complaint_comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_access_complaint(complaint_id)
  );
create policy "Authors remove their comments"
  on public.complaint_comments for delete to authenticated
  using (author_id = (select auth.uid()));
create policy "Admins have full report comment access"
  on public.complaint_comments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Users read public updates for accessible reports"
  on public.complaint_updates for select to authenticated
  using (
    public.can_access_complaint(complaint_id)
    and (is_public or public.can_manage_complaint(complaint_id))
  );
create policy "Barangay officials update reports in their barangay"
  on public.complaint_updates for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_manage_complaint(complaint_id)
  );
create policy "Admins have full report update access"
  on public.complaint_updates for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Users read votes for accessible reports"
  on public.complaint_votes for select to authenticated
  using (public.can_access_complaint(complaint_id));
create policy "Users vote on accessible reports as themselves"
  on public.complaint_votes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.can_access_complaint(complaint_id)
  );
create policy "Users remove their own report vote"
  on public.complaint_votes for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "Admins have full report vote access"
  on public.complaint_votes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Signed-in users can read community posts"
  on public.community_posts for select to authenticated using (true);
create policy "Users create their own community posts"
  on public.community_posts for insert to authenticated
  with check (author_id = (select auth.uid()) and not is_pinned);
create policy "Authors edit their own community posts"
  on public.community_posts for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()) and not is_pinned);
create policy "Authors remove their own community posts"
  on public.community_posts for delete to authenticated
  using (author_id = (select auth.uid()));
create policy "Admins have full community post access"
  on public.community_posts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Signed-in users can view community post images"
  on public.community_post_images for select to authenticated using (true);
create policy "Post authors attach their own images"
  on public.community_post_images for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and exists (
      select 1 from public.community_posts
      where community_posts.id = post_id
        and community_posts.author_id = (select auth.uid())
    )
  );
create policy "Uploaders remove their own community post images"
  on public.community_post_images for delete to authenticated
  using (uploaded_by = (select auth.uid()));
create policy "Admins have full community post image access"
  on public.community_post_images for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Signed-in users can read post comments"
  on public.community_post_comments for select to authenticated using (true);
create policy "Users comment on posts as themselves"
  on public.community_post_comments for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "Authors remove their post comments"
  on public.community_post_comments for delete to authenticated
  using (author_id = (select auth.uid()));
create policy "Admins have full community post comment access"
  on public.community_post_comments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Signed-in users can read post likes"
  on public.community_post_likes for select to authenticated using (true);
create policy "Users like posts as themselves"
  on public.community_post_likes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users remove their own post likes"
  on public.community_post_likes for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "Admins have full community post like access"
  on public.community_post_likes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Users read published announcements for their scope"
  on public.announcements for select to authenticated
  using (
    public.is_admin()
    or (
      published_at <= now()
      and (
        exists (
          select 1 from public.profiles
          where profiles.id = (select auth.uid())
            and profiles.role = 'citizen'
        )
        or barangay_id is null
        or barangay_id = (
          select profiles.barangay_id from public.profiles
          where profiles.id = (select auth.uid())
        )
      )
    )
  );
create policy "Staff publish announcements in their barangay"
  on public.announcements for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_manage_barangay(barangay_id)
  );
create policy "Staff update announcements in their barangay"
  on public.announcements for update to authenticated
  using (public.can_manage_barangay(barangay_id))
  with check (public.can_manage_barangay(barangay_id));
create policy "Staff remove announcements in their barangay"
  on public.announcements for delete to authenticated
  using (public.can_manage_barangay(barangay_id));
create policy "Admins have full announcement access"
  on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));
create policy "Admins have full notification access"
  on public.notifications for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Signed-in users can view complaint evidence" on storage.objects;
drop policy if exists "Users upload evidence into their own folder" on storage.objects;
drop policy if exists "Users delete evidence from their own folder" on storage.objects;
drop policy if exists "Signed-in users can view community media" on storage.objects;
drop policy if exists "Users upload community media into their own folder" on storage.objects;
drop policy if exists "Users delete community media from their own folder" on storage.objects;
create policy "Users view evidence for accessible reports"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'complaint-evidence'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.can_access_complaint_path((storage.foldername(name))[2])
    )
  );
create policy "Users upload evidence into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'complaint-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Users delete evidence from their own folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'complaint-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Users can view community media"
  on storage.objects for select to authenticated
  using (bucket_id = 'community-media');
create policy "Users upload community media into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'community-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Users delete community media from their own folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'community-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Admins have full storage access"
  on storage.objects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update, delete on public.barangays to authenticated;
grant select, insert, update, delete on public.complaints to authenticated;
grant select, insert, update, delete on public.complaint_images to authenticated;
grant select, insert, update, delete on public.complaint_comments to authenticated;
grant select, insert, update, delete on public.complaint_updates to authenticated;
grant select, insert, update, delete on public.complaint_votes to authenticated;
grant select, insert, update, delete on public.community_posts to authenticated;
grant select, insert, update, delete on public.community_post_images to authenticated;
grant select, insert, update, delete on public.community_post_comments to authenticated;
grant select, insert, update, delete on public.community_post_likes to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_barangay_official() from public, anon;
revoke all on function public.can_access_complaint(uuid) from public, anon;
revoke all on function public.can_access_complaint_path(text) from public, anon;
revoke all on function public.can_manage_complaint(uuid) from public, anon;
revoke all on function public.can_manage_barangay(uuid) from public, anon;
revoke all on function public.mark_notification_read(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_barangay_official() to authenticated;
grant execute on function public.can_access_complaint(uuid) to authenticated;
grant execute on function public.can_access_complaint_path(text) to authenticated;
grant execute on function public.can_manage_complaint(uuid) to authenticated;
grant execute on function public.can_manage_barangay(uuid) to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;

commit;
