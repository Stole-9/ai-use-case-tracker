# Plan: Employee use cases (`_specs/employee-use-cases.md`)

> **Status:** approved, not built yet. Start at Step 0 when asked to implement.

## Context
Second feature: employees record how they use AI. They list, create, edit and delete their own use cases, and see status and manager comment without being able to change them. Authentication is live on `main` (merged PRs #1 and #2).

**Protection of `status` and `manager_comment`: a database trigger** (approved), because it covers every write path and the app keeps using normal saves. Rejected alternative: revoke column updates and add a `SECURITY DEFINER` function for managers. Column privileges alone cannot work: employees and managers share the `authenticated` role.

## Step 0: Start
- Branch `claude/feature/employee-use-cases` from updated `main`.
- Write the spec `_specs/employee-use-cases.md` from `_specs/template.md`.

## Step 1: Database
New file `supabase/migrations/20261213000001_use_cases.sql`:
- `use_cases` with the required columns; `user_id` defaults to `auth.uid()`; checks for `ai_tool`, `status`, `hours_saved_per_week >= 0`, non-blank `title` and `problem`; index on `(user_id, created_at desc)`
- Trigger before insert or update:
  - sets `created_at` / `updated_at` itself
  - a new row from the app must be `Idea` with no comment
  - `id`, `user_id`, `created_at` can never change
  - a non-manager changing `status` or `manager_comment` gets an error
  - a manager editing someone else's row may change only those two columns
  - skipped when there is no logged-in user (SQL editor, later seed data)
- RLS: select own or `is_manager()`; insert own; update own or manager; delete own only
- Grants: none for `anon`; select, insert, update, delete for `authenticated`

Manager policies are included now so the rules are complete; manager screens come later.

## Step 2: App
| File | Change |
|---|---|
| `src/lib/constants.js` (new) | `AI_TOOLS`, `STATUSES` |
| `src/lib/useDepartments.js` (new) | Department loading moved out of `pages/SignUp.jsx`, used by both forms |
| `src/lib/errors.js` | Message for data errors, reusing `isNetworkError` and `NETWORK_MESSAGE` |
| `src/components/StatusBadge.jsx` (new) | Coloured status label |
| `src/pages/MyUseCases.jsx` | Replace placeholder: own rows newest first with title, AI tool, hours, status, manager comment, Edit and Delete (with confirmation); loading, empty and error states |
| `src/pages/UseCaseForm.jsx` (new) | Create and edit; reuses `Field` and `inputClass` from `components/AuthForm.jsx` |
| `src/App.jsx` | Protected routes `/use-cases/new` and `/use-cases/:id/edit` |

Details that matter:
- The list and edit queries **filter by the logged-in user's id**, because RLS lets managers read every row.
- Department defaults to the user's own. Hours accepts decimals; empty or negative is rejected.
- Saving sends only the five form fields. Status and comment are shown read-only.
- If an update or delete affects no row, show "not found" rather than success.

## Step 3: Tests
- `tests/use-cases.test.jsx`: list and empty state, required fields and hours validation, create payload (no status or comment), edit prefill, delete with confirmation, error display.
- Update the Supabase mock in `tests/auth.test.jsx`, since the home page now loads data.
- `tests/security/use-cases-rls.mjs`, run like `auth-rls.mjs` with the anon key. With two employees: reading, editing or deleting the other's row fails; changing own status or comment fails; inserting with `In use` or for another user fails; anonymous reads nothing. Manager checks run if `MANAGER_EMAIL` and `MANAGER_PASSWORD` are set.

## Your manual steps
1. Run the new migration in the Supabase SQL editor **before** merging (live site and previews share this database).
2. For manager checks, sign up one account and promote it: `update profiles set role = 'manager' where id = (select id from auth.users where email = '...');`
3. Claude commits and pushes when asked; you open and merge the pull request.
4. Delete test users afterwards.

## Verification
1. `npm run test` and `npm run build` pass.
2. `npm run dev`: create, edit, delete; newest appears first; a second user sees none of them.
3. Both security scripts pass; `rowsecurity = true` for `use_cases`.
4. After merge: repeat create and edit on the Netlify site and refresh an edit URL.

**Not included:** manager review, dashboard, and the 10 sample use cases.
