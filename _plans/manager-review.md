# Plan: Manager review (`_specs/manager-review.md`)

> **Status:** approved. Changed on implementation: no comment length limit (not in the requirements), so no database migration.

## Context
Third feature: managers see every employee's use case with the author's name, filter by status and department, change the status and write a short comment. Employee use cases are live (PR #3).

The permissions already exist and were tested against Supabase: managers can read all use cases and profiles, and the trigger lets them change only `status` and `manager_comment` on other people's rows. **This feature is mostly screens.**

## Step 0: Start
- Branch `claude/feature/manager-review` from updated `main`.
- Write the spec `_specs/manager-review.md` from `_specs/template.md`.

## Step 1: Database
No changes. The existing policies and trigger already cover manager review.

## Step 2: App
| File | Change |
|---|---|
| `src/pages/ManagerReview.jsx` (new) | All use cases, newest first: title, problem, author, department, AI tool, hours, date, status and comment |
| `src/App.jsx` | `/review` inside `<ProtectedRoute role="manager">` (the `role` prop already exists) |
| `src/components/Layout.jsx` | Links "My use cases" and "Review", shown to managers only |

Behaviour:
- One query with embedded `departments(name)` and `profiles(full_name)`.
- Filters for status and department (the use case's department), combined, applied in the browser. "All" by default, with a count and an empty message.
- Each use case has a status dropdown, a comment box and its own **Save** button, enabled only after a change. Only changed fields are sent; an empty comment is stored as none.
- A save that updates no row shows "not found"; errors keep what was typed.
- Reuses `STATUSES`, `StatusBadge`, `Loading`, `useDepartments`, `dataErrorMessage`, `inputClass`.
- Managers keep their own "My use cases" page. Employees opening `/review` are sent home.

## Step 3: Tests
- `tests/manager-review.test.jsx`: list with author names, both filters and their combination, saving status and comment (only those fields), error display, employee redirected from `/review`, link hidden from employees.
- Extend `tests/security/use-cases-rls.mjs` manager checks: author name is readable.

## Your manual steps
1. Use a manager account with a **strong password** (promote in the SQL editor). The grader will need one.
2. Claude commits and pushes when asked; you open and merge the pull request.

## Verification
1. `npm run test` and `npm run build` pass.
2. `npm run dev` as manager: see two employees' use cases with names, filter, change status, add a comment, refresh and check it stayed.
3. As the employee: see the new status and comment, read-only; `/review` redirects home.
4. Run the security script with `MANAGER_EMAIL` and `MANAGER_PASSWORD`.
5. After merge: repeat the manager check on Netlify and refresh `/review`.

**Not included:** dashboard and the 10 sample use cases.
