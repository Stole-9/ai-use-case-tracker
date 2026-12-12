# Plan: Soft Modern redesign (`_specs/redesign.md`)

## Context
Part B of the redesign: apply `Design.md` to the rest of the app. The dashboard (PR #5, merged) is already in that style. The user chose **look only**: every screen keeps working as it does today. No database changes, and the requirements still win over `Design.md` (our four statuses).

## Step 0: Start
Branch `claude/feature/redesign` from updated `main`; spec `_specs/redesign.md` from `_specs/template.md`.

## Step 1: Foundations
- `src/index.css`: brand tokens (exist), Inter font, class-based dark mode, focus rings, respect reduced motion.
- New dependency `@fontsource-variable/inter` (font served by our own site). Icons are a few inline SVGs, no icon library.
- Dark mode toggle: saved in `localStorage`, follows the system setting on first visit; a small script in `index.html` avoids a white flash.
- Shared class names for cards, buttons and inputs (`src/lib/ui.js`), used by every screen. `Field` and `inputClass` (`components/AuthForm.jsx`) stay the single form style.

## Step 2: App shell (`components/Layout.jsx`)
- **Desktop (1024px and up):** sticky 240px sidebar with Dashboard (manager), My use cases, Review (manager); name, avatar initials and role pill at the bottom.
- **Mobile:** the same navigation as a bottom tab bar, plus a floating "+ New" button.
- Top bar with dark-mode toggle and Log out. Page headings stay in the pages. Width `max-w-6xl`. GitHub footer stays on every page.
- One navigation element restyled by screen size, so links are not duplicated.

## Step 3: Screens
| Screen | Change |
|---|---|
| Login, Sign up | Split screen: CSS gradient panel with one line about the app; 400px card; note "Employees sign up here. Managers are assigned by an admin." |
| My use cases | Card grid instead of the table: title (2 lines), tool and department chips (add `departments(name)` to the query), large hours in emerald, status badge, dashed "Manager note", Edit and Delete. Count in the header; empty state "Log your first AI win" |
| Use case form | Restyled card; same fields and validation |
| Review | Restyled filter bar and review cards; same filters and Save |
| Dashboard | Dark mode, including chart text and tracks |

- `StatusBadge.jsx`: one mapping with a dot and tint (Idea sky, Testing amber, In use emerald, Rejected rose); the dashboard status chart uses the same colours.
- `Loading.jsx`: skeletons shaped like the content, still announced as "Loading".
- Chart colours are re-checked against the dark background with the dataviz validator.

## Step 4: Tests
Existing tests must keep passing (only texts that change are updated). Add `tests/theme.test.jsx`: toggle switches and remembers dark mode, system setting used on first visit; navigation shows the right links per role.

## Verification
1. `npm run test` and `npm run build` pass.
2. I screenshot every screen with mock data in headless Edge: light and dark, wide and narrow.
3. You check as employee and manager on `npm run dev`: sign up, create, edit, delete, review, dashboard.
4. After merge: check the live site and refresh `/review` and `/dashboard`.

**Not included:** card/table toggle, slide-in form, custom delete dialog, review table and detail drawer, search and extra filters, command palette, Quick approve, toasts and undo.
