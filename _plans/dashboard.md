# Plan: Manager dashboard with charts (`_specs/dashboard.md`)

## Context
Last required feature. Managers need to see the impact of AI use: hours saved per week (`In use` only), use cases per status, hours per department and most used tools. The user decided:
- **Charts are required** (CLAUDE.md currently says optional).
- **Own chart components**, no chart library.
- **`Design.md` ("Soft Modern") applies to the whole app.** It is done in two parts, one branch each: **A** (this plan) dashboard in that style; **B** (planned later) restyle of the other screens, sidebar, mobile tab bar, dark mode.
- **Sample data** is part of this feature.

PR #4 (manager review) is merged. Managers can already read all use cases (RLS, tested), so **no migration and no policy changes**.

## Step 0: Start
- Branch `claude/feature/dashboard` from updated `main`.
- Spec `_specs/dashboard.md` from `_specs/template.md`.
- Copy `..\Design.md` into the repo root so it is versioned. Add a note: the requirements win where they differ (statuses are Idea, Testing, In use, Rejected).
- CLAUDE.md: charts are required; point to `Design.md`.

## Step 1: Dashboard page (`/dashboard`)
| Row | Content |
|---|---|
| 1. Tiles | **Hours saved per week** (large gradient tile, `In use` only) · In use (count) · In pipeline (Idea + Testing) · Average hours per use case (`In use`) |
| 2. Charts | **Most used AI tools**: horizontal bars, all use cases, most first (2/3 width) · **Hours saved by department**: donut with legend showing hours and %, `In use` only (1/3 width) |
| 3. Details | **Use cases per status**: bars for all four statuses · **Departments** table: hours and `In use` count, ranked, with small progress bars |

- Each section states what it counts. Empty states on every section.
- Values are always written as text next to the marks, plus a hover tooltip, so nothing depends on colour alone.
- Left out from Design.md: trend/delta lines (no history is stored) and "Approved" (not one of our statuses).

| File | Change |
|---|---|
| `src/pages/Dashboard.jsx` (new) | One query: `ai_tool, status, hours_saved_per_week, department_id, departments(name)`; loading and error states |
| `src/lib/stats.js` (new) | Pure functions for all totals; unrounded sums, rounded only for display |
| `src/components/charts/BarChart.jsx`, `DonutChart.jsx` (new) | HTML/Tailwind bars, SVG donut |
| `src/App.jsx` | `/dashboard` inside the existing `<ProtectedRoute role="manager">` |
| `src/components/Layout.jsx` | "Dashboard" link for managers |
| `src/index.css` | Brand theme tokens from Design.md (reused by part B) |

Reuse: `AI_TOOLS`, `STATUSES` (`lib/constants.js`), `useDepartments`, `Loading`, `dataErrorMessage`, `supabase`.

Colours: department donut uses `#4f46e5 #0ea5e9 #d97706 #7c3aed #059669` in alphabetical department order (checked colour-blind safe with the dataviz validator; Design.md's own order failed because indigo and violet look alike). Tool bars are one indigo. Status bars match the badge colours.

## Step 2: Sample data (`supabase/seed.sql`)
- 14 use cases across 5 departments, all tools, all statuses (at least 6 `In use`), a few manager comments.
- Authors are **existing** users (round robin), skipping `rls-test-*` accounts. No fake accounts. Fails with a clear message if there are no users.
- Fixed ids with `on conflict do nothing`, so running it twice adds nothing.

## Step 3: Tests (`tests/dashboard.test.jsx`)
- `stats.js`: only `In use` counts towards hours, status counts include zeros, tools sorted, decimals, empty list.
- Page: shows the numbers and chart labels, empty and error states, employee redirected from `/dashboard`, link hidden from employees.

No new security script: the dashboard reads through the same rules already covered by `tests/security/use-cases-rls.mjs`.

## Your manual steps
1. Delete the `rls-test-*` users (this also removes their use cases).
2. Optional: sign up 2 or 3 users with realistic names in different departments, so the samples show different authors.
3. Run `supabase/seed.sql` in the Supabase SQL editor.
4. Ask me to commit and push; open and merge the pull request.

## Verification
1. `npm run test` and `npm run build` pass.
2. `npm run dev` as manager: check total hours and counts against the Review page; change a status to `In use` and see the numbers move.
3. As an employee: no Dashboard link, `/dashboard` redirects home.
4. After merge: check the live site and refresh `/dashboard`.

**Not included:** part B (app-wide redesign).
