-- Departments and profiles, sign-up trigger and Row Level Security.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.departments (
  id   uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null check (length(trim(full_name)) > 0),
  department_id uuid not null references public.departments (id),
  role          text not null default 'employee' check (role in ('employee', 'manager')),
  created_at    timestamptz not null default now()
);

-- Sign-up needs departments to exist, so they are part of the schema.
insert into public.departments (name)
values ('Sales'), ('Marketing'), ('Finance'), ('HR'), ('IT')
on conflict (name) do nothing;

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER so that policies on profiles can call it without recursion.
create function public.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'manager'
  );
$$;

revoke execute on function public.is_manager() from public, anon;
grant execute on function public.is_manager() to authenticated;

-- Creates the profile for every new auth user. The role is hard-coded: anything
-- the client sends in the metadata is ignored. A missing or invalid name or
-- department raises an error, which also rolls back the auth user.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, department_id, role)
  values (
    new.id,
    trim(new.raw_user_meta_data ->> 'full_name'),
    (new.raw_user_meta_data ->> 'department_id')::uuid,
    'employee'
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.departments enable row level security;
alter table public.profiles enable row level security;

-- Clients may only read. With no insert/update/delete grant or policy,
-- nobody can change a role from the app.
revoke all on public.departments from anon, authenticated;
revoke all on public.profiles from anon, authenticated;

grant select on public.departments to anon, authenticated;
grant select on public.profiles to authenticated;

-- Anonymous visitors need the list for the sign-up dropdown.
create policy "Anyone can read departments"
  on public.departments for select
  to anon, authenticated
  using (true);

create policy "Users read own profile, managers read all"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()) or (select public.is_manager()));
