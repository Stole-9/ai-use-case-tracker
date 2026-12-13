# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project overview

**AI Use Case Tracker** is a web app built for the AI Academy course. Employees record the ways they use AI tools at work (the problem, the tool, the hours saved per week). Managers review every use case, set its status, add comments and see a dashboard of the impact.

Everything runs on free tiers: **Vite + React + supabase-js + Tailwind**, the database and auth on **Supabase**, hosting on **Netlify**, with automatic deploys from GitHub `main`.

The core app is built and live. Two optional stretch goals come next (see Stretch goals), in this order: a screenshot attachment in Supabase Storage, then auto-categorization with a Supabase Edge Function. Categorization uses the Gemini API free tier.

## Golden rules

1. **Security lives in the database, not the frontend.** Hiding a button is not security. Every permission rule must be enforced by RLS policies, triggers or database functions. The UI only mirrors those rules for usability.
2. **Never use the `service_role` key** in frontend code, the repository, `.env.example` or Netlify. The frontend uses only the anon (publishable) key.
3. **`main` must always be deployable.** Never commit directly to `main`. Each feature gets its own branch and is merged through a GitHub pull request.
4. **Keep the required table and column names exactly as specified** (see Data model). You may add columns, but never rename or remove the required ones.
5. **Every schema change is a migration file** in `supabase/migrations/`, so the database can be rebuilt from the code.
6. **Before writing the status/comment protection (trigger or function), explain the options first** (trigger vs. `SECURITY DEFINER` RPC vs. column privileges) with their trade-offs, and wait for the user to pick one. This is a course requirement.
7. Don't commit `.env`. Keep `.env.example` up to date with variable names only, no values.
8. **The LLM API key lives only in Supabase secrets** (`supabase secrets set`). It must never appear in the frontend or the repository: not in `.env`, `.env.example`, Netlify or any `VITE_` variable. The `categorize-use-case` Edge Function also uses the server-only Supabase key that Supabase provides inside functions; that key is never written in any file.

## Tech stack

| Layer      | Choice                                                   |
|------------|----------------------------------------------------------|
| Build      | Vite                                                     |
| UI         | React (function components + hooks), React Router        |
| Styling    | Tailwind CSS                                             |
| Backend    | Supabase (Postgres, Auth, RLS) via `@supabase/supabase-js` |
| Server code | Supabase Edge Functions (`supabase/functions/`), calling the Gemini API (stretch goal 1) |
| File storage | Supabase Storage, private bucket (stretch goal 2)      |
| Tests      | Vitest + React Testing Library (in `./tests`)            |
| Hosting    | Netlify (continuous deployment from GitHub `main`)       |

Use plain JavaScript (JSX) unless the user asks for TypeScript. Keep dependencies minimal. The dashboard has charts (required), built with our own components in `src/components/charts/`, not a chart library. Visual style: see `Design.md`.

## Commands

```bash
npm install          # install dependencies
npm run dev          # start dev server (http://localhost:5173)
npm run build        # production build to dist/
npm run preview      # preview the production build
npm run test         # run Vitest
npm run lint         # lint (if configured)

# Edge Functions (Supabase CLI)
supabase secrets set <NAME>=<value>               # run by the user; never write the value into a file
supabase functions deploy categorize-use-case
```

## Environment variables

`.env` (git-ignored) and `.env.example` (committed, no values):

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Set the same two variables in Netlify → Site settings → Environment variables. Nothing else is needed in the frontend. The LLM API key is not one of these: it is a Supabase secret, read only by the Edge Function.

## Planned project structure

```
.
├── public/
│   └── _redirects               # "/*  /index.html  200": SPA routing on Netlify
├── src/
│   ├── lib/supabase.js          # single Supabase client (anon key from import.meta.env)
│   ├── context/AuthContext.jsx  # session + profile (role, department)
│   ├── components/              # Layout, Navbar, Footer (GitHub link), ProtectedRoute, StatusBadge, ...
│   ├── pages/
│   │   ├── Login.jsx / SignUp.jsx
│   │   ├── MyUseCases.jsx       # employee: list own use cases
│   │   ├── UseCaseForm.jsx      # employee: create / edit
│   │   ├── ManagerReview.jsx    # manager: all use cases, filters, status, comment
│   │   └── Dashboard.jsx        # manager: KPIs
│   ├── App.jsx                  # routes
│   └── main.jsx
├── supabase/
│   ├── migrations/              # schema, triggers, functions, RLS, numbered and ordered
│   ├── functions/               # Edge Functions, e.g. categorize-use-case/
│   └── seed.sql                 # departments + ≥10 sample use cases across ≥3 departments
├── tests/                       # Vitest tests
├── _specs/                      # feature specs (created via /spec)
├── _plans/                      # implementation plans
├── .env.example
└── CLAUDE.md
```

## Data model (Supabase)

Required names. Do not rename.

### `departments`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `default gen_random_uuid()` |
| name | text | e.g. Sales, Marketing, Finance, HR, IT (unique, not null) |

### `profiles`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, references `auth.users(id)` on delete cascade |
| full_name | text | entered at sign-up |
| department_id | uuid | references `departments(id)` |
| role | text | `'employee'` or `'manager'`, default `'employee'`, check constraint |
| created_at | timestamptz | default `now()` |

### `use_cases`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK, `default gen_random_uuid()` |
| user_id | uuid | references `profiles(id)`, the author |
| title | text | not null |
| problem | text | not null |
| ai_tool | text | check in (`ChatGPT`, `Claude`, `Copilot`, `Gemini`, `Other`) |
| department_id | uuid | references `departments(id)` |
| hours_saved_per_week | numeric | check `>= 0` |
| status | text | check in (`Idea`, `Testing`, `In use`, `Rejected`), default `'Idea'` |
| manager_comment | text | optional, manager only |
| created_at | timestamptz | default `now()` |
| updated_at | timestamptz | set by a trigger on every update |
| image_path | text | stretch goal 2: optional; `<user_id>/<id>` in the private `screenshots` bucket (PNG or JPG, max 2 MB) |
| category | text | stretch goal 1: `Writing`, `Analysis`, `Customer support`, `Coding`, `Research`, `Automation`, `Other` |

Status values are exactly `Idea`, `Testing`, `In use`, `Rejected` (note the space in `In use`). Use shared constants in the frontend (e.g. `src/lib/constants.js`) for statuses and AI tools.

## Database & security requirements

All of this goes into SQL migrations under `supabase/migrations/`:

- **Profile creation trigger:** an `AFTER INSERT ON auth.users` trigger (`SECURITY DEFINER`) creates the `profiles` row from `raw_user_meta_data` (`full_name`, `department_id`). It **always sets `role = 'employee'`** and ignores any role sent from the client.
- **`updated_at` trigger** on `use_cases`.
- **RLS enabled on every table** (`departments`, `profiles`, `use_cases`).
- **departments:** logged-in users and anonymous visitors (for the sign-up dropdown) can `SELECT`. No client writes. A `SECURITY DEFINER` list function may replace anonymous access later.
- **profiles:** users can read their own profile. Managers can read all profiles (needed to show author names). Profiles are read-only from the app: no insert, update or delete grants or policies, so **nobody can change `role`**.
- **use_cases (employee):** `SELECT`, `INSERT`, `UPDATE` and `DELETE` only where `user_id = auth.uid()`. On insert, `user_id` must equal `auth.uid()`.
- **use_cases (employee, column protection):** employees **cannot set or change `status` or `manager_comment`**, even on their own rows. RLS is per row, so this needs a trigger or function (see Golden rule 6). On insert by a non-manager, force `status = 'Idea'` and `manager_comment = null` (or reject).
- **use_cases (manager):** can `SELECT` all rows and `UPDATE` `status` and `manager_comment`.
- **Role check helper:** use a `SECURITY DEFINER` function such as `public.is_manager()` with a fixed `search_path`, so policies don't hit RLS recursion on `profiles`.
- Promote a manager only through the Supabase SQL editor (e.g. `update profiles set role = 'manager' where ...`), never from the app.

### Mandatory security tests

Verify every rule against the real database (Supabase SQL editor with `set role authenticated` + JWT claims, or from the browser console with the anon key while logged in as an employee). Document the results in the PR:

- Employee tries to read another employee's use case → **returns nothing / fails**
- Employee tries to update `status` on their own use case → **fails**
- Employee tries to update `manager_comment` → **fails**
- Employee tries to update their own `role` → **fails**
- Sign-up with `role: 'manager'` in metadata → profile still gets `employee`
- Manager can read all use cases and update status + comment → **succeeds**
- Logged-in user can read departments; anonymous user cannot read use cases

Added by the stretch goals:

- The LLM API key is not in the repository or in the built frontend (`dist/`)
- The author and a manager can view a use case's image → **succeeds**
- Another employee tries to view it → **fails**
- Anonymous visitor tries to view it → **fails**

## Features

### Auth (`feature/auth`)
- Sign up with email, password, full name and department (dropdown from `departments`)
- Log in and log out. Session is kept with the Supabase client
- The login page shows the email and password of a demo manager account, so the grader can test both roles (public on purpose; the grader signs up for their own employee account)
- Protected routes. Manager-only routes check `profile.role` (UI convenience; the DB still enforces)

### Employee: Use cases (`feature/use-case-form`)
- List of own use cases with status and manager comment (read only)
- Create, edit and delete own use cases: title, problem, AI tool, department, hours saved per week
- Form validation: title and problem required, hours ≥ 0

### Manager: Review (`feature/manager-review`)
- List of all use cases from all employees, with the author's name
- Filters by status and by department
- Change the status: Idea, Testing, In use, Rejected
- Add or edit a short manager comment

### Manager: Dashboard (`feature/dashboard`)
- Total hours saved per week (**only status `In use`**)
- Number of use cases per status
- Hours saved per week by department (`In use` only, stated in the UI)
- Most used AI tools (count per tool, sorted desc)
- Number cards, charts (required) and a department table

### Other
- **Seed data:** at least 10 sample use cases across at least 3 departments, so the dashboard shows real numbers (`supabase/seed.sql`; seed users/profiles as needed, with mixed statuses including several `In use`)
- **Footer** with a link to the project's GitHub repository on every page

## Stretch goals

Optional; they do not affect the grade. The numbers are the course's; **build 2 (screenshot attachment) first, then 1 (auto-categorization)**. Build them one at a time, each with its own spec, plan, implementation, tests and pull request. Don't add requirements beyond these; where something is not specified, ask in the plan.

### 1. Auto-categorization with a Supabase Edge Function (`claude/feature/<slug>`)
- Add a `category` column to `use_cases`
- Write an Edge Function `categorize-use-case` that receives the title and problem, calls an LLM API (Claude or OpenAI; we use Google's Gemini instead, on its free tier, by the project owner's choice) and returns one category from a fixed list: Writing, Analysis, Customer support, Coding, Research, Automation, Other
- Call it after a use case is created and save the result in the `category` column
- Store the LLM API key as a Supabase secret (`supabase secrets set`). It must never appear in the frontend or the repository
- Deploy the function with the Supabase CLI (`supabase functions deploy`) and keep its code in `supabase/functions/`
- Show the number of use cases per category on the dashboard

### 2. Screenshot attachment (`claude/feature/<slug>`)
- Employees can attach one image to a use case
- Store it in a private Supabase Storage bucket, with policies so only the author and managers can view it

The bucket and its policies are created by a migration. As with Golden rule 6, explain the protection options before writing protection code (for example, who may write `category`).

## Git workflow

- One GitHub repository. `main` is always deployable and auto-deploys to Netlify.
- One branch per feature. The `/spec` command creates branches as `claude/feature/<slug>`. Branches named like `feature/auth`, `feature/use-case-form`, `feature/manager-review`, `feature/dashboard` are also fine.
- Suggested order: `feature/setup` (Vite + Tailwind + Supabase client + `_redirects` + footer) → `feature/database` (migrations, RLS, seed) → `feature/auth` → `feature/use-case-form` → `feature/manager-review` → `feature/dashboard`.
- Stretch goals: one pull request for this spec update, then one per feature (screenshot attachment first, then auto-categorization).
- Commit often, with messages that say what changed (e.g. `Add RLS policies for use_cases`).
- Merge into `main` only via a pull request on GitHub. Make sure `npm run build` passes before opening a PR.
- Commit or push only when the user asks.

## Development workflow

1. `/spec <idea>` → creates a branch and `_specs/<slug>.md` from `_specs/template.md`
2. Plan mode → save the plan in `_plans/<slug>.md`
3. Implement, add tests in `./tests`, run `npm run test` and `npm run build`
4. For DB changes: add a new migration file (never edit an already-applied one), apply it in Supabase, and run the security tests above
5. Open a PR → merge → Netlify deploys

Netlify deploys only the frontend. Migrations and Edge Functions are applied to Supabase separately, so do that before merging a PR whose frontend depends on them.

## Deployment checklist

**Netlify**
- Site connected to the GitHub repo, deploys from `main`
- Build command `npm run build`, publish directory `dist`
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
- `public/_redirects` contains `/*  /index.html  200`

**Supabase**
- Authentication → URL Configuration → Site URL = the Netlify URL
- Authentication → Email: **turn off email confirmation**, so the grader can sign up and log in right away
- Free projects pause after about a week of inactivity. Open the dashboard and resume the project before grading
- Stretch goals: new migrations applied, LLM API key set with `supabase secrets set`, `categorize-use-case` deployed with `supabase functions deploy`

## Coding conventions

- Small, focused components. Data access goes through the single client in `src/lib/supabase.js`
- Always handle `{ data, error }` from supabase-js and show errors to the user
- Show loading and empty states
- Do dashboard aggregations in the client from a single query, or in a SQL view/function (a view must respect RLS: use `security_invoker = true`)
- No secrets in code. No `service_role` anywhere
