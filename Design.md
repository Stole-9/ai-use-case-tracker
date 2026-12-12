> **Project note:** this is the design direction for the app. Where it differs from the
> requirements in [CLAUDE.md](CLAUDE.md), the requirements win: statuses are `Idea`,
> `Testing`, `In use` and `Rejected`. It is applied in two parts: the dashboard first, then
> the rest of the app.

# Design Direction: "Soft Modern"

Calm, airy, and product-grade, like Linear, Vercel, or Notion. Generous whitespace,
bento-style dashboard cards, subtle depth, and one vivid accent. Light mode is the default,
with full dark-mode support.

## Foundations
- Font: Inter (or Geist). Use `font-feature-settings: "tnum"` (tabular numbers) on all KPI and hours values.
- Neutrals: zinc. Page background `zinc-50` (light) / `zinc-950` (dark).
- Brand: indigo-600 to violet-600 gradient, used sparingly: primary buttons, hero KPI tile, focus rings.
- Savings/positive: emerald-500. Warnings: amber-500. Danger: rose-500.
- Radius: `rounded-xl` for inputs and buttons, `rounded-2xl` for cards, `rounded-full` for badges.
- Surfaces: `bg-white ring-1 ring-zinc-900/5 shadow-sm` (light). `bg-zinc-900/60 ring-white/10 backdrop-blur` (dark).
- Motion: 150–200ms `ease-out`. Cards lift with `hover:-translate-y-0.5 hover:shadow-md`. Respect `prefers-reduced-motion`.

### Tailwind v4 theme (`src/index.css`)
```css
@import "tailwindcss";

@theme {
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --color-brand-500: #6366f1;   /* indigo-500 */
  --color-brand-600: #4f46e5;   /* indigo-600 */
  --color-accent-600: #7c3aed;  /* violet-600 */
  --radius-card: 1rem;
}
```

## Status badges (one mapping, used everywhere)
| Status | Color | Label |
|---|---|---|
| submitted | sky | Submitted |
| in_review | amber | In review |
| needs_changes | orange | Needs changes |
| approved | emerald | Approved |
| rejected | rose | Rejected |

Each badge is a pill with a 1.5px colored dot, `text-xs font-medium`, and a tinted background such as `bg-emerald-500/10 text-emerald-700 dark:text-emerald-300`.

## App shell
- **Desktop (≥1024px):** left sidebar 240px, sticky. Sections: Dashboard (manager only), My use cases, Review (manager only). Footer shows the user's avatar, name, and role pill.
- **Mobile:** bottom tab bar with 3–4 icons plus a centered floating "+ New" button.
- **Top bar:** page title, search (⌘K opens a command palette, optional), dark-mode toggle, user menu.
- Content max width `max-w-6xl`, padding `px-4 sm:px-6 lg:px-8`.

## Screens

**Login / Sign-up:** split screen. Left panel has a soft animated gradient mesh (CSS only, no images) with a one-line value prop. Right panel is a centered card, 400px wide, with an inline-validated form and a subtle "Employees sign up here. Managers are assigned by an admin." note.

**My use cases (employee):**
- Header: "Your AI use cases" with a count and a primary "New use case" button.
- Toggle between card grid (default) and table view.
- Each card: title (2-line clamp), tool chip, department chip, large "3.5 h/wk" figure in emerald, status badge, and a dashed "Manager note" block when a comment exists.
- Empty state: a centered icon in a gradient circle, "Log your first AI win", and a button.
- Create/edit in a right-side Sheet (Radix Dialog styled as a drawer) on desktop, a full-screen sheet on mobile.
- Delete uses a confirm dialog with destructive styling.

**Review queue (manager):**
- Sticky filter bar: search, status multi-select, department, tool, employee, and date range. Filters sync to the URL (`?status=submitted&dept=Sales`).
- Dense table with sortable columns, row hover, and status badges. Clicking a row opens a detail drawer.
- Drawer: full details (read-only except status select and comment textarea), a "Save review" button, and a "Quick approve" action.
- Toast on save with an undo option if feasible.

**Dashboard (manager), bento grid:**
- Row 1: hero KPI "Hours saved per week" (gradient tile, large tabular number), then "Approved use cases", "In pipeline", and "Avg hours per use case" tiles. Each tile has a small trend or delta line.
- Row 2: horizontal bar chart "Hours saved by tool" (2/3 width) and donut chart "Share by department" (1/3 width).
- Row 3: a ranked leaderboard table of top departments and tools with mini progress bars.
- Charts use the brand palette in this order: indigo, violet, sky, emerald, amber, rose, zinc. Tooltips use the card style.

## Interaction and polish checklist
- Skeleton loaders shaped like the real content, never bare spinners.
- Empty states on every list and chart, each with a clear next action.
- Focus-visible rings `ring-2 ring-brand-500 ring-offset-2`. Full keyboard navigation in dialogs and tables.
- Form errors appear inline under fields, not as alerts.
- Dark mode toggle persists in localStorage and respects `prefers-color-scheme` on first visit.