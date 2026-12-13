-- One private screenshot per use case.
-- Files are stored as <author id>/<use case id> in the "screenshots" bucket.

-- ---------------------------------------------------------------------------
-- Link from a use case to its image
-- ---------------------------------------------------------------------------
alter table public.use_cases add column image_path text;

-- The path is fully decided by the row, so it can never point at another image.
alter table public.use_cases
  add constraint use_cases_image_path_check
  check (image_path is null or image_path = user_id::text || '/' || id::text);

-- Same rules as before; image_path joins the columns only the author may change.
create or replace function public.protect_use_case()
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
     and (new.title, new.problem, new.ai_tool, new.department_id, new.hours_saved_per_week,
          new.image_path)
         is distinct from
         (old.title, old.problem, old.ai_tool, old.department_id, old.hours_saved_per_week,
          old.image_path) then
    raise exception 'Only the author can edit this use case'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Private bucket. Supabase enforces the size and type limits on every upload.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('screenshots', 'screenshots', false, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Who may touch the files. Row Level Security is already on for storage.objects,
-- and there is no policy for anonymous visitors.
-- ---------------------------------------------------------------------------
create policy "Screenshots: author and managers can view"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'screenshots'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_manager())
    )
  );

-- Upload and overwrite: the name must match one of your own use cases, so there
-- is at most one file per use case.
create policy "Screenshots: author can upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'screenshots'
    and exists (
      select 1 from public.use_cases u
      where u.user_id = (select auth.uid())
        and objects.name = u.user_id::text || '/' || u.id::text
    )
  );

create policy "Screenshots: author can replace"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'screenshots'
    and exists (
      select 1 from public.use_cases u
      where u.user_id = (select auth.uid())
        and objects.name = u.user_id::text || '/' || u.id::text
    )
  );

-- By folder only, so the file can still be removed after its use case is deleted.
create policy "Screenshots: author can remove"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'screenshots'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
