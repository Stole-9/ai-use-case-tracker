# Spec for authentication

branch: claude/feature/authentication

## Summary
This is the first feature of the AI Use Case Tracker. Users can sign up, log in and log out with email and password through Supabase Auth, and every page behind login redirects to the login page when nobody is logged in.

The app does not exist yet, so this feature also lays the foundation from CLAUDE.md that authentication depends on:
- the Vite + React + Tailwind + supabase-js project
- the environment variable setup
- the Netlify SPA redirect
- a shared page layout with the GitHub footer link
- the database objects that sign-up writes to: the `departments` table, the `profiles` table, the profile-creation trigger and their Row Level Security policies

The `use_cases` table and its features are out of scope and come in later branches.

## Functional Requirements

**Project foundation**
- A Vite + React app styled with Tailwind, using React Router for pages and one shared Supabase client set up from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- Only the anon (publishable) key is used. The `service_role` key appears nowhere in the code, the repository or `.env.example`.
- `.env` is git-ignored. `.env.example` is committed with the two variable names and no values.
- `public/_redirects` contains the SPA rule `/*  /index.html  200`, so refreshing any route on Netlify does not return a 404.
- A shared layout with a header (app name, logged-in user's name, Log out button) and a footer linking to the project's GitHub repository, shown on every page including login and sign-up.
- `npm run dev`, `npm run build`, `npm run preview` and `npm run test` all work.

**Database (migrations in `supabase/migrations/`)**
- A `departments` table with the required columns, seeded with at least Sales, Marketing, Finance, HR and IT.
- A `profiles` table with the required columns (`id`, `full_name`, `department_id`, `role`, `created_at`), where `role` allows only `employee` or `manager` and defaults to `employee`.
- A trigger that creates a profile automatically when a new auth user is created. It takes the full name and department from the sign-up data and always sets the role to `employee`, whatever the client sends.
- Row Level Security is turned on for `departments` and `profiles`.
- Logged-in users can read departments. The sign-up page must also be able to list departments before the user is logged in, so this needs an explicit decision (see Open Questions).
- Users can read their own profile.
- Users cannot change their own role, and nobody can change a role from the app.
- A manager-check helper function is created now so later features can reuse it.

**Sign up**
- A sign-up page with the fields full name, email, password and department (a dropdown loaded from `departments`).
- Every field is required. The email must be valid, and the password must meet Supabase's minimum length (6 characters).
- When sign-up succeeds, the user is logged in straight away (email confirmation is off in Supabase) and sent to the home page.
- Errors are shown clearly next to the form, for example an email already in use, a weak password or a network failure.
- The page links to the login page.

**Log in**
- A login page with email and password.
- When login succeeds, the user goes to the page they originally asked for, or to the home page.
- Wrong credentials show a clear, generic error message.
- The page links to the sign-up page.

**Log out**
- A Log out button in the header ends the Supabase session and sends the user to the login page.

**Session and route protection**
- The session survives a page refresh.
- While the session is loading on startup, a loading state is shown instead of flashing the login page.
- Every page except login and sign-up is protected. Opening a protected page while logged out redirects to login and remembers where the user was going.
- A logged-in user who opens login or sign-up is sent to the home page.
- After login, the logged-in user's profile (full name, department, role) is available to the whole app, ready for the role-based routes later.
- A placeholder home page ("My use cases", coming soon) proves that route protection works.
- A role-aware protected route option exists, so manager-only pages can be added later. It is a UI convenience only: the database still enforces every permission.

**Deployment**
- The app builds and deploys on Netlify from `main`, with both environment variables set in the Netlify site settings.
- The Supabase Site URL is set to the Netlify URL, and email confirmation is turned off.

## Possible Edge Cases
- Signing up with an email that is already registered.
- The departments list fails to load or comes back empty on the sign-up page.
- The profile trigger fails (for example a missing or invalid department), so sign-up must surface an error and not leave a half-created user unnoticed.
- A malicious sign-up sends `role: manager` in its metadata. The profile must still be `employee`.
- A logged-in user tries to update their own role from the browser console. This must fail.
- Refreshing on a deep link (for example `/dashboard`) on Netlify, both logged in and logged out.
- The session expires or is revoked while the app is open. The user should end up on login.
- The user logs out in one tab while another tab is open.
- Supabase environment variables are missing at build or run time. The app should show a clear configuration error, not a blank page.
- The free Supabase project is paused, so requests fail.
- Double-submitting the login or sign-up form.

## Acceptance Criteria
- A new visitor can sign up with full name, email, password and department, and lands on the home page already logged in.
- The new user's profile row exists with the right full name and department, and `role = employee`.
- A registered user can log in and log out. After logout, protected pages redirect to login.
- Opening any protected URL while logged out redirects to login. After logging in, the user returns to that URL.
- Refreshing any page, locally and on Netlify, keeps the session and does not return a 404.
- A logged-in user cannot change their own role (verified from the browser console with the anon key), and a sign-up that sends `role: manager` still creates an `employee`.
- Row Level Security is on for `departments` and `profiles`, and the migrations in `supabase/migrations/` rebuild the schema, trigger and policies from scratch.
- The footer with the GitHub link appears on every page.
- `.env.example` exists with no values, `.env` is ignored, and no `service_role` key exists anywhere.
- `npm run build` and `npm run test` pass. The branch is merged into `main` through a GitHub pull request, and Netlify deploys it successfully.

## Open Questions
- **Departments on the sign-up page:** CLAUDE.md says "all logged-in users can read departments", but a visitor who is not logged in must choose a department when signing up. Which option should we use?
  - Option A: let anonymous visitors read departments too (low risk, because department names are not sensitive).
  - Option B: use a small `SECURITY DEFINER` function that returns only department ids and names.
- Should users be able to change their own full name or department after signing up, or are profiles read-only for now?
- Is "forgot password" needed, or is it out of scope for the course?
- What exact GitHub repository URL goes in the footer?
- How do we create the first manager account? (Suggested: promote a user by hand in the Supabase SQL editor.)

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- The login form shows validation errors for an empty or invalid email and an empty password, and calls Supabase sign-in with the entered values.
- The sign-up form requires full name, email, password and department, and sends the full name and department as sign-up metadata.
- An error returned by Supabase (for example invalid credentials) is shown to the user.
- A protected route redirects to the login page when there is no session, and shows its content when a session exists.
- A logged-in user opening the login page is redirected to the home page.
- The Log out button calls Supabase sign-out and the user ends up on the login page.
- The footer with the GitHub repository link is rendered.
- Manual database security checks, documented in the pull request:
  - a sign-up that sends `role: manager` produces an `employee` profile
  - a logged-in user cannot update their own role
  - Row Level Security is on for `departments` and `profiles`
