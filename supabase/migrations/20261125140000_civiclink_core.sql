create extension if not exists pgcrypto;

create type public.user_role as enum ('citizen', 'government', 'admin');
create type public.requested_user_role as enum ('citizen', 'government');
create type public.complaint_category as enum (
  'electricity',
  'flooding',
  'illegal_logging',
  'water_supply',
  'road_damage',
  'waste_management',
  'public_safety',
  'noise_complaint',
  'infrastructure',
  'other'
);
create type public.complaint_priority as enum ('critical', 'high', 'normal', 'low');
create type public.complaint_status as enum (
  'pending',
  'in_review',
  'assigned',
  'in_progress',
  'resolved',
  'closed'
);
create type public.announcement_priority as enum ('urgent', 'important', 'informational');
create type public.notification_type as enum (
  'status_update',
  'assignment',
  'comment',
  'announcement',
  'duplicate_detected'
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  role public.user_role not null default 'citizen',
  requested_role public.requested_user_role not null default 'citizen',
  department_name text,
  barangay text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 160),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column department_id uuid references public.departments (id) on delete set null;

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete restrict,
  title text not null check (char_length(title) between 5 and 160),
  description text not null check (char_length(description) between 10 and 5000),
  category public.complaint_category not null default 'other',
  priority public.complaint_priority not null default 'normal',
  status public.complaint_status not null default 'pending',
  address text not null check (char_length(address) between 3 and 300),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  barangay text,
  assigned_department_id uuid references public.departments (id) on delete set null,
  assigned_to uuid references public.profiles (id) on delete set null,
  duplicate_of uuid references public.complaints (id) on delete set null,
  ai_analysis jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint complaint_coordinates_are_paired
    check ((latitude is null) = (longitude is null)),
  constraint complaint_not_its_own_duplicate
    check (duplicate_of is null or duplicate_of <> id)
);

create table public.complaint_images (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create table public.complaint_comments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete restrict,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.complaint_updates (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete restrict,
  status public.complaint_status,
  message text not null check (char_length(message) between 1 and 2000),
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.complaint_votes (
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (complaint_id, user_id)
);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete restrict,
  content text not null check (char_length(content) between 1 and 5000),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.community_post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create table public.community_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete restrict,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.community_post_likes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments (id) on delete set null,
  author_id uuid not null references public.profiles (id) on delete restrict,
  title text not null check (char_length(title) between 3 and 180),
  content text not null check (char_length(content) between 1 and 10000),
  priority public.announcement_priority not null default 'informational',
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  title text not null check (char_length(title) between 1 and 180),
  message text not null check (char_length(message) between 1 and 2000),
  related_complaint_id uuid references public.complaints (id) on delete cascade,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index complaints_reporter_created_idx
  on public.complaints (reporter_id, created_at desc);
create index complaints_status_priority_idx
  on public.complaints (status, priority, created_at desc);
create index complaints_category_idx on public.complaints (category);
create index complaints_department_idx on public.complaints (assigned_department_id);
create index complaints_duplicate_idx on public.complaints (duplicate_of);
create index complaint_comments_report_created_idx
  on public.complaint_comments (complaint_id, created_at);
create index complaint_updates_report_created_idx
  on public.complaint_updates (complaint_id, created_at);
create index community_posts_created_idx on public.community_posts (created_at desc);
create index community_post_comments_created_idx
  on public.community_post_comments (post_id, created_at);
create index announcements_published_idx on public.announcements (published_at desc);
create index notifications_recipient_created_idx
  on public.notifications (recipient_id, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

create function public.is_government_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('government', 'admin')
  );
$$;

create function public.can_manage_department(target_department_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.is_admin() or exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'government'
      and department_id = target_department_id
      and department_id is not null
  );
$$;

create function public.can_manage_report(target_report_id uuid)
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
    where complaints.id = target_report_id
      and profiles.role = 'government'
      and profiles.department_id is not null
      and (
        complaints.assigned_department_id is null
        or complaints.assigned_department_id = profiles.department_id
      )
  );
$$;

create function public.protect_profile_role()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (
      new.role is distinct from old.role
      or new.department_id is distinct from old.department_id
    )
    and (select auth.uid()) is not null
    and not public.is_admin()
  then
    raise exception 'Only an administrator can change profile roles';
  end if;
  return new;
end;
$$;

create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested_role_value public.requested_user_role;
begin
  requested_role_value := case
    when new.raw_user_meta_data ->> 'role' in ('official', 'government')
      then 'government'::public.requested_user_role
    else 'citizen'::public.requested_user_role
  end;

  insert into public.profiles (
    id,
    full_name,
    requested_role,
    department_name,
    barangay
  )
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'CivicLink resident'
    ),
    requested_role_value,
    nullif(btrim(new.raw_user_meta_data ->> 'department'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'barangay'), '')
  );

  return new;
end;
$$;

create function public.mark_notification_read(notification_id uuid)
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

create trigger profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();
create trigger profiles_protect_role
before update on public.profiles
for each row execute function public.protect_profile_role();
create trigger complaints_updated_at
before update on public.complaints
for each row execute function public.set_updated_at();
create trigger community_posts_updated_at
before update on public.community_posts
for each row execute function public.set_updated_at();
create trigger announcements_updated_at
before update on public.announcements
for each row execute function public.set_updated_at();
create trigger auth_user_create_profile
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_images enable row level security;
alter table public.complaint_comments enable row level security;
alter table public.complaint_updates enable row level security;
alter table public.complaint_votes enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_post_images enable row level security;
alter table public.community_post_comments enable row level security;
alter table public.community_post_likes enable row level security;
alter table public.announcements enable row level security;
alter table public.notifications enable row level security;

create policy "Profiles are visible to signed-in users"
  on public.profiles for select to authenticated using (true);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

create policy "Signed-in users can read departments"
  on public.departments for select to authenticated using (true);
create policy "Administrators manage departments"
  on public.departments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "Signed-in users can read community reports"
  on public.complaints for select to authenticated using (true);
create policy "Residents create their own pending reports"
  on public.complaints for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and priority = 'normal'
    and assigned_department_id is null
    and assigned_to is null
    and resolved_at is null
  );
create policy "Officials manage reports"
  on public.complaints for update to authenticated
  using (public.can_manage_report(id))
  with check (
    public.is_admin()
    or exists (
      select 1 from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'government'
        and profiles.department_id = complaints.assigned_department_id
    )
  );
create policy "Owners can remove pending reports"
  on public.complaints for delete to authenticated
  using (
    reporter_id = (select auth.uid())
    and status = 'pending'
    and not exists (
      select 1 from public.complaint_images
      where complaint_images.complaint_id = complaints.id
    )
  );
create policy "Administrators can remove reports"
  on public.complaints for delete to authenticated using (public.is_admin());

create policy "Signed-in users can view report evidence"
  on public.complaint_images for select to authenticated using (true);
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
  using (uploaded_by = (select auth.uid()) or public.is_admin());

create policy "Signed-in users can read report comments"
  on public.complaint_comments for select to authenticated using (true);
create policy "Users comment as themselves"
  on public.complaint_comments for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "Authors remove their comments"
  on public.complaint_comments for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

create policy "Users read public report updates"
  on public.complaint_updates for select to authenticated
  using (is_public or public.is_government_user());
create policy "Officials publish report updates"
  on public.complaint_updates for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_manage_report(complaint_id)
  );

create policy "Signed-in users can read report votes"
  on public.complaint_votes for select to authenticated using (true);
create policy "Users vote once per report"
  on public.complaint_votes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users remove their own report vote"
  on public.complaint_votes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Signed-in users can read community posts"
  on public.community_posts for select to authenticated using (true);
create policy "Users create their own community posts"
  on public.community_posts for insert to authenticated
  with check (author_id = (select auth.uid()) and not is_pinned);
create policy "Authors edit their own community posts"
  on public.community_posts for update to authenticated
  using (author_id = (select auth.uid()) or public.is_admin())
  with check (
    (author_id = (select auth.uid()) and not is_pinned)
    or public.is_admin()
  );
create policy "Authors remove their own community posts"
  on public.community_posts for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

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
create policy "Authors remove their community post images"
  on public.community_post_images for delete to authenticated
  using (
    uploaded_by = (select auth.uid())
    or public.is_admin()
  );

create policy "Signed-in users can read post comments"
  on public.community_post_comments for select to authenticated using (true);
create policy "Users comment on posts as themselves"
  on public.community_post_comments for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "Authors remove their post comments"
  on public.community_post_comments for delete to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());

create policy "Signed-in users can read post likes"
  on public.community_post_likes for select to authenticated using (true);
create policy "Users like posts as themselves"
  on public.community_post_likes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Users remove their own post likes"
  on public.community_post_likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can read published announcements"
  on public.announcements for select to authenticated
  using (published_at <= now() or public.is_government_user());
create policy "Officials publish announcements"
  on public.announcements for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and public.can_manage_department(department_id)
  );
create policy "Officials update announcements"
  on public.announcements for update to authenticated
  using (public.can_manage_department(department_id))
  with check (public.can_manage_department(department_id));
create policy "Officials remove announcements"
  on public.announcements for delete to authenticated
  using (public.can_manage_department(department_id));

create policy "Users read their own notifications"
  on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.departments to authenticated;
grant select, insert, update, delete on public.complaints to authenticated;
grant select, insert, delete on public.complaint_images to authenticated;
grant select, insert, delete on public.complaint_comments to authenticated;
grant select, insert on public.complaint_updates to authenticated;
grant select, insert, delete on public.complaint_votes to authenticated;
grant select, insert, update, delete on public.community_posts to authenticated;
grant select, insert, delete on public.community_post_images to authenticated;
grant select, insert, delete on public.community_post_comments to authenticated;
grant select, insert, delete on public.community_post_likes to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select on public.notifications to authenticated;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.is_government_user() from public, anon;
revoke all on function public.can_manage_department(uuid) from public, anon;
revoke all on function public.can_manage_report(uuid) from public, anon;
revoke all on function public.mark_notification_read(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_government_user() to authenticated;
grant execute on function public.can_manage_department(uuid) to authenticated;
grant execute on function public.can_manage_report(uuid) to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'complaint-evidence',
  'complaint-evidence',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'community-media',
  'community-media',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Signed-in users can view complaint evidence"
  on storage.objects for select to authenticated
  using (bucket_id = 'complaint-evidence');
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
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );
create policy "Signed-in users can view community media"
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
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );
