# Spec for redesign

branch: claude/feature/redesign

## Summary
Apply the "Soft Modern" look from `Design.md` to the whole app. Look only: every screen keeps
working as before. The dashboard already uses the style.

## Functional Requirements
- Inter font, zinc neutrals, indigo and violet brand, rounded cards
- Dark mode with a toggle, remembered in the browser, following the system on the first visit
- Desktop: sidebar with the navigation and the user's name and role. Mobile: bottom tab bar
  with a "New" button
- Login and sign-up: split screen with a short line about the app
- My use cases shown as cards
- One status badge style everywhere
- Skeletons while loading and friendly empty states
- The GitHub footer link stays on every page

## Possible Edge Cases
- Browser storage is blocked: the toggle still works for the visit
- Long titles, names and comments
- Narrow phone screens: the tab bar must not cover content

## Acceptance Criteria
- Everything that worked before still works, for employees and managers
- Both themes are readable on every screen
- Employees see no Review or Dashboard link

## Open Questions
- None. Table toggle, drawers, extra filters, command palette and toasts are not included.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- Dark mode toggle and first visit
- Navigation links per role
