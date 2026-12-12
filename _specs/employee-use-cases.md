# Spec for employee-use-cases

branch: claude/feature/employee-use-cases

## Summary
Employees record how they use AI tools at work. They can list, create, edit and delete their own use cases, and see the status and manager comment without being able to change them.

## Functional Requirements
- A list of the logged-in user's own use cases, newest first, showing title, AI tool, hours saved per week, status and manager comment.
- A form with: title (required), problem it solves (required, multi-line), AI tool (ChatGPT, Claude, Copilot, Gemini, Other), department (loaded from the database) and hours saved per week (0 or more).
- Employees can edit and delete their own use cases.
- New use cases start with status Idea.
- Status and manager comment are read-only for employees, enforced by the database.

## Possible Edge Cases
- A use case is deleted in another tab before it is saved or deleted again.
- Someone opens the edit page of a use case that is not theirs.
- A manager also has their own use cases: their list must still show only their own.
- The browser console is used to set status, manager comment or another user's id.

## Acceptance Criteria
- An employee can create, edit and delete their own use cases.
- An employee cannot read another employee's use case.
- An employee cannot change status or manager comment, even on their own use case.
- Row Level Security is on for use_cases.

## Open Questions
- None. The status and comment protection uses a database trigger.

## Testing Guidelines
Create test files in the ./tests folder covering:
- the list, its empty state and deleting with confirmation
- form validation and the data sent on create and edit
- database rules, with a script that uses the anon key against the real project
