create function public.is_citizen()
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
      and role = 'citizen'
  );
$$;

revoke all on function public.is_citizen() from public, anon;
grant execute on function public.is_citizen() to authenticated;

create policy "Only citizens can create reports"
  on public.complaints as restrictive
  for insert to authenticated
  with check (public.is_citizen());
