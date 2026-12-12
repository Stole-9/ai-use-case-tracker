-- Use cases, column protection trigger and Row Level Security.

create table public.use_cases (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid()
                         references public.profiles (id) on delete cascade,
  title                text not null check (length(trim(title)) > 0),
  problem              text not null check (length(trim(problem)) > 0),
  ai_tool              text not null
                         check (ai_tool in ('ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other')),
  department_id        uuid not null references public.departments (id),
  hours_saved_per_week numeric not null
                         check (hours_saved_per_week >= 0 and hours_saved_per_week < 'Infinity'),
  status               text not null default 'Idea'
                         check (status in ('Idea', 'Testing', 'In use', 'Rejected')),
  manager_comment      text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index use_cases_user_created_idx on public.use_cases (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Column protection. Row Level Security works per row, not per column, and
-- employees and managers share the "authenticated" role, so a trigger decides
-- who may write which column.
-- ---------------------------------------------------------------------------
create function public.protect_use_case()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  -- No logged-in user: SQL editor or seed script. Anonymous clients have no
  -- grants on this table, so they never get here.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'Idea' or new.manager_comment is not null then
      raise exception 'A new use case must have status Idea and no manager comment'
        using errcode = '42501';
    end if;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;

  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id
     or new.created_at is distinct from old.created_at then
    raise exception 'id, user_id and created_at cannot be changed'
      using errcode = '42501';
  end if;

  if (new.status is distinct from old.status
      or new.manager_comment is distinct from old.manager_comment)
     and not public.is_manager() then
    raise exception 'Only a manager can change status or manager comment'
      using errcode = '42501';
  end if;

  if old.user_id is distinct from auth.uid()
     and (new.title, new.problem, new.ai_tool, new.department_id, new.hours_saved_per_week)
         is distinct from
         (old.title, old.problem, old.ai_tool, old.department_id, old.hours_saved_per_week) then
    raise exception 'Only the author can edit this use case'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke execute on function public.protect_use_case() from public, anon, authenticated;

create trigger protect_use_case
  before insert or update on public.use_cases
  for each row execute function public.protect_use_case();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.use_cases enable row level security;

revoke all on public.use_cases from anon, authenticated;
grant select, insert, update, delete on public.use_cases to authenticated;

create policy "Read own use cases, managers read all"
  on public.use_cases for select
  to authenticated
  using (user_id = (select auth.uid()) or (select public.is_manager()));

create policy "Create own use cases"
  on public.use_cases for insert
  to authenticated
  with check (user_id = (select auth.uid()));

-- Which columns each of them may change is decided by the trigger.
create policy "Update own use cases, managers update all"
  on public.use_cases for update
  to authenticated
  using (user_id = (select auth.uid()) or (select public.is_manager()))
  with check (user_id = (select auth.uid()) or (select public.is_manager()));

create policy "Delete own use cases"
  on public.use_cases for delete
  to authenticated
  using (user_id = (select auth.uid()));
