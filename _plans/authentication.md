# Plan: Authentication (`_specs/authentication.md`)

> **Status:** approved, not built yet. Start at Step 0 when asked to build.

## Context
First feature of the AI Use Case Tracker: email/password sign-up, login, logout and protected pages with Supabase Auth. The repo holds only docs (`CLAUDE.md`, spec, `/spec` command), so this also lays the app foundation and the `departments`/`profiles` database objects. Branch: `claude/feature/authentication`.

**Decisions:** anonymous visitors may read `departments` (a `SECURITY DEFINER` function is a possible later change); profiles are read-only; no "forgot password"; a Supabase project already exists; footer links to `https://github.com/Stole-9/ai-use-case-tracker`.

## Step 0: Prerequisites
- Node.js/npm are not installed. Install with `winget install OpenJS.NodeJS.LTS` (may show a Windows admin prompt), then refresh PATH and check `node -v`.

## Step 1: Foundation
Write the files by hand (the folder is not empty, so no `npm create vite`).
- `package.json` with scripts `dev`, `build`, `preview`, `test`
  - deps: `react`, `react-dom`, `react-router-dom`, `@supabase/supabase-js`
  - dev: `vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `jsdom`, `@testing-library/{react,jest-dom,user-event}`
- `vite.config.js` (React, Tailwind, Vitest jsdom), `index.html`, `src/main.jsx`, `src/index.css` (`@import "tailwindcss"`)
- `.gitignore` (`node_modules`, `dist`, `.env`, `.env.*`, `!.env.example`, `.claude/settings.local.json`)
- `.env.example` (two names, no values), `public/_redirects`, `.nvmrc` (same Node major for Netlify)

## Step 2: Database
`supabase/migrations/20261212000001_departments_profiles.sql`:
- `departments` (`name` unique, not null), with Sales, Marketing, Finance, HR, IT inserted here because sign-up depends on them
- `profiles` (`id` → `auth.users` on delete cascade, `full_name` and `department_id` not null, `role` default `employee` with check, `created_at`)
- `public.is_manager()`: `SECURITY DEFINER`, `set search_path = ''`
- `public.handle_new_user()` + `AFTER INSERT ON auth.users`: reads `full_name` and `department_id` from metadata, hard-codes `role = 'employee'`. Missing or invalid data raises, which rolls back the auth user too
- RLS on both tables, with explicit grants:
  - `departments`: `SELECT` for `anon` and `authenticated`
  - `profiles`: `SELECT` for `authenticated` where own row or `is_manager()`
  - no insert/update/delete policies or grants, so no client can change a role

Update `CLAUDE.md` so its security section records that anonymous visitors can read departments and profiles are read-only.

## Step 3: App (`src/`)
| File | Purpose |
|---|---|
| `lib/supabase.js` | Single client; `null` if env vars are missing, so `App` shows a configuration error instead of a blank page |
| `context/AuthContext.jsx` | `session`, `profile` (with department name), `loading`, `signOut`. Uses `onAuthStateChange`; profile is loaded in a separate effect, not inside that callback (avoids a supabase-js deadlock) |
| `components/ProtectedRoute.jsx` | Loading state; redirect to `/login` keeping the requested URL; optional `role` prop |
| `components/PublicOnlyRoute.jsx` | Logged-in users go to the requested URL or `/`. This is the only post-login redirect |
| `components/Layout.jsx`, `Footer.jsx` | Header with name and Log out; GitHub footer link |
| `pages/Login.jsx` | Validation, generic "Invalid email or password", separate network error |
| `pages/SignUp.jsx` | Full name, email, password (min 6), department dropdown with load-error and empty states; `signUp` sends `full_name`, `department_id` as metadata; message if no session is returned |
| `pages/MyUseCases.jsx` | "Coming soon" placeholder at `/` |
| `App.jsx` | Routes: `/login`, `/signup`, protected `/`, unknown paths → `/` |

Both forms disable the submit button while pending. Logout ends on `/login` with no remembered URL.

## Step 4: Tests
- `tests/` with a mocked Supabase client: login validation and call, sign-up required fields and metadata, error display, protected redirect and access, logged-in redirect away from `/login`, logout, footer link.
- `tests/security/auth-rls.mjs` (not part of `npm test`), run with `node --env-file=.env`, using only the anon key against the real project:
  - sign-up with `role: 'manager'` gives `employee`
  - updating own role fails
  - anonymous can read departments but no profiles
  - a user sees only their own profile
  - sign-up with a bad department fails
  - It creates test users; delete them in the Supabase dashboard afterwards.

## Your manual steps
**Supabase** (before the live test)
1. Copy `.env.example` to `.env` and fill in the Project URL and anon key. Never the `service_role` key.
2. Run the migration in the SQL editor (first check that `departments`/`profiles` don't already exist).
3. Authentication → Email: turn off "Confirm email".

**GitHub and Netlify** (after verification)
1. Claude commits and pushes when asked; you open and merge the PR on GitHub (`gh` is not installed).
2. In Netlify, connect the repo: build `npm run build`, publish `dist`, add both `VITE_` variables.
3. In Supabase, set the Site URL to the Netlify URL.

## Verification
1. `npm run test` and `npm run build` pass.
2. `npm run dev`: sign up → home; refresh keeps session; log out; open `/` → login → back to `/`; duplicate email and wrong password show errors.
3. Run the security script; in the SQL editor confirm `rowsecurity = true` for both tables. Record results for the PR.
4. Search the repo to confirm no `service_role` key and `.env` is untracked.
5. After merge: refresh `/login` on Netlify (no 404) and repeat sign-up there.
