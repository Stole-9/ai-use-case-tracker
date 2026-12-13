-- Category per use case, written only by the categorize-use-case Edge Function.

alter table public.use_cases add column category text;

alter table public.use_cases
  add constraint use_cases_category_check
  check (category in ('Writing', 'Analysis', 'Customer support', 'Coding', 'Research',
                      'Automation', 'Other'));

-- Same rules as before. New: no logged-in user can write category, and changing
-- the title or problem clears it, so that it is asked again.
create or replace function public.protect_use_case()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  -- No logged-in user: SQL editor, seed script, or the Edge Function's server
  -- key. Anonymous clients have no grants on this table, so they never get here.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'Idea' or new.manager_comment is not null then
      raise exception 'A new use case must have status Idea and no manager comment'
        using errcode = '42501';
    end if;
    if new.category is not null then
      raise exception 'Only the categorization function can set the category'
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

  if new.category is distinct from old.category then
    raise exception 'Only the categorization function can set the category'
      using errcode = '42501';
  end if;

  if old.user_id is distinct from auth.uid()
     and (new.title, new.problem, new.ai_tool, new.department_id, new.hours_saved_per_week,
          new.image_path)
         is distinct from
         (old.title, old.problem, old.ai_tool, old.department_id, old.hours_saved_per_week,
          old.image_path) then
    raise exception 'Only the author can edit this use case'
      using errcode = '42501';
  end if;

  if (new.title, new.problem) is distinct from (old.title, old.problem) then
    new.category := null;
  end if;

  return new;
end;
$$;

-- What the Edge Function needs with its server key.
grant select, update on public.use_cases to service_role;
grant select on public.profiles to service_role;

-- Saves the answer only if the text it was based on is still the same.
create function public.set_use_case_category(
  use_case_id uuid,
  expected_title text,
  expected_problem text,
  new_category text
)
returns boolean
language sql
set search_path = ''
as $$
  with saved as (
    update public.use_cases
    set category = new_category
    where id = use_case_id
      and title = expected_title
      and problem = expected_problem
    returning 1
  )
  select exists (select 1 from saved);
$$;

revoke execute on function public.set_use_case_category(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.set_use_case_category(uuid, text, text, text) to service_role;
