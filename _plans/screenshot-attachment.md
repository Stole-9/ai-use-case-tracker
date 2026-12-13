# Plan: Screenshot attachment (`_specs/screenshot-attachment.md`)


## Context
Stretch goal 2: an employee can attach one image to a use case, stored in a private Supabase Storage bucket that only the author and managers can read.

## Decisions (yours)
- Protection: **one folder per user**, object name `<user_id>/<use_case_id>`, enforced by storage policies and a column rule
- Files: **PNG and JPG only, up to 2 MB**
- The author can **replace and remove** the image
- Shown on the **edit form, Review cards and My use cases cards** (small preview, click to enlarge)

## 1. Database: `supabase/migrations/20261214000001_screenshots.sql`
- `use_cases.image_path text`, optional, with a check: it is null or exactly `user_id/id`, so it can never point at another person's image
- Replace `protect_use_case()` so `image_path` joins the author-only columns (a manager cannot change it); other rules unchanged
- Bucket `screenshots`: private, 2 MB limit, `image/png` and `image/jpeg` (Supabase enforces both)
- Policies on `storage.objects`, for logged-in users only:

| Action | Allowed when |
|---|---|
| Read | the folder is your user id, or `public.is_manager()` |
| Upload, overwrite | the name is exactly `<your id>/<id of one of your use cases>` |
| Delete | the folder is your user id |

The name rule gives at most one file per use case. Anonymous visitors get no policy.

## 2. Frontend
- **`src/lib/images.js`** (new): allowed types and size, file check, upload (overwrite, no caching), remove
- **`src/components/Screenshot.jsx`** (new): loads the image with `download()` as the logged-in user, so there is no link that can be copied and shared. Thumbnail, click for full size in a dialog, "Screenshot unavailable" if the file is missing
- **`pages/UseCaseForm.jsx`**: file field with preview and a Remove button. Save order: the use case (same five fields as now), then the upload, then `image_path`
  - If the upload fails, the use case stays saved; the form moves to edit mode with an error, so retrying does not create a duplicate
  - Removing: clear `image_path`, then delete the file
- **`pages/MyUseCases.jsx`**: select `image_path`, show the preview; after deleting a use case, delete its file
- **`pages/ManagerReview.jsx`** and **`components/ReviewCard.jsx`**: select `image_path`, show the preview
- Reuse `Field`/`inputClass`, `alertBox`, `dataErrorMessage`, `btnSecondary`

## 3. Tests
- `tests/screenshots.test.jsx`: attach on create, save without an image, wrong type or too large rejected, failed upload shows an error and does not duplicate, remove, preview for author and manager
- `tests/security/screenshots-rls.mjs` (real database, anon key, same style as `use-cases-rls.mjs`): author and manager can read; another employee and anonymous cannot; another employee cannot upload, overwrite or delete; `image_path` cannot point elsewhere; a second file, a wrong type and a file over 2 MB are refused

## 4. Docs
Add `image_path` to the data model in `CLAUDE.md`.

## Verification
1. `npm run test` and `npm run build` pass
2. **You run the migration in the Supabase SQL editor** (before testing and before merging)
3. Run the security script, with manager login for the manager checks; delete its test users afterwards
4. You test on `npm run dev` as employee (add, replace, remove, delete) and as manager (view)
5. I commit and push when you ask; after the PR is merged, check the live site

## Known limit
If a user is deleted in the Supabase dashboard, their use cases go but the image files stay in the bucket (still private).
