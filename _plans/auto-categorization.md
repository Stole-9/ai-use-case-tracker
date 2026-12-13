# Plan: Auto-categorization (`_specs/auto-categorization.md`)


## Context
Stretch goal 1: an Edge Function asks Gemini which of seven categories a use case belongs to, the result is saved in `use_cases.category`, and the dashboard counts use cases per category.

## Decisions (yours)
- **Only the function writes the category**
- Changing title or problem asks again; after a failure it stays "Not categorized" and is retried on the next save
- A **one-time script** categorizes existing use cases
- Shown on the dashboard **and on the My use cases and Review cards**

Model: `gemini-3.5-flash-lite` (light, free tier per Google's docs), one constant in the function.

## 1. Database: `supabase/migrations/20261215000001_category.sql`
- `use_cases.category text`, optional, check: one of Writing, Analysis, Customer support, Coding, Research, Automation, Other
- Replace `protect_use_case()` (keeping all current rules): logged-in users, managers included, cannot set or change `category`; when the author changes title or problem, the database clears it

## 2. Edge Function: `supabase/functions/categorize-use-case/`
- `category.js`: the list, the prompt and the answer check (plain code, testable with Vitest)
- `index.ts`: browser access headers, then:
  1. Require a logged-in user (verified in the function); otherwise 401
  2. Receive `useCaseId`, `title`, `problem`
  3. Read the row: the caller must be its author, or a manager (for the script), and the text sent must match what is stored
  4. If it already has a category, return it without calling Gemini
  5. Ask Gemini (`npm:@google/genai`, answer restricted to the list, 10 s timeout)
  6. Accept only a listed value; save it only if title and problem are still unchanged; return it
- The key is read from the `GEMINI_API_KEY` secret. The server-only Supabase key is the one Supabase provides inside functions; it is never written in any file. Errors never include keys

## 3. Frontend
- `lib/constants.js`: `CATEGORIES`; `lib/categorize.js`: calls `supabase.functions.invoke`, ignores failures
- `pages/UseCaseForm.jsx`: call it after a successful save, without waiting, so Gemini never blocks or breaks saving (the function skips rows that already have a category)
- `lib/stats.js` + `pages/Dashboard.jsx`: new "Use cases per category" bar chart (existing `BarChart`), with "Not categorized" when there are any
- `MyUseCases.jsx`, `ReviewCard.jsx`, `ManagerReview.jsx`: select `category`, show it as a `chip`

## 4. Script, docs, ignore rules
- `scripts/categorize-missing.mjs`: logs in as manager (password from an environment variable), calls the function for each use case without a category, one at a time with a short pause; safe to rerun
- `CLAUDE.md`: note that the server-only key is used only inside the Edge Function
- `.gitignore`: add `supabase/.temp/`

## 5. Tests
- `tests/categorization.test.jsx`: called after create and edit; saving works when it fails; an unlisted answer is rejected; dashboard counts, including "Not categorized"; chip on cards
- `tests/security/categorize-rls.mjs` (real project): anonymous refused; another employee refused; nobody can set or change `category` from the browser; a changed title clears it; a real call returns a listed value

## Verification and your steps (in this order)
1. `npm run test` and `npm run build`
2. You run the migration in the SQL editor
3. You log in to the Supabase CLI, set the secret with `supabase secrets set` (typed at a prompt, not saved in history) and run `supabase functions deploy` through `npx` (no Docker needed)
4. Run the security script, then the one-time script
5. You test on `npm run dev`; I commit and push when you ask; then merge and check the live site

## Good to know
- On Gemini's free tier, Google may use the titles and problems you send, and people may review them: no confidential data
- Free-tier limits are not published; a failed call just leaves "Not categorized"
- A logged-in user could use up the free limit by repeatedly editing their own use cases; accepted for this project
