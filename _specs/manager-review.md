# Spec for manager-review

branch: claude/feature/manager-review

## Summary
Managers review every employee's use case: they see who wrote it, filter the list, change the status and add a short comment.

## Functional Requirements
- A list of all use cases from all employees, with the author's name.
- Filters by status and by department.
- Change the status of a use case: Idea, Testing, In use, Rejected.
- Add or edit a short manager comment.
- Only managers see the Review link and page. Employees who open it are sent home.

## Possible Edge Cases
- A use case is deleted by its author while the manager is reviewing it.
- Saving fails: the typed status and comment must not be lost.
- No use cases at all, or none matching the filters.
- A comment is cleared.

## Acceptance Criteria
- A manager sees all use cases with author names and can filter them.
- A status or comment change is saved and visible to the author.
- An employee cannot change status or comment, and cannot open the page.

## Open Questions
- None. No length limit on the comment: the requirements do not set one.

## Testing Guidelines
Create test files in the ./tests folder covering the list, the filters, saving, errors and access for employees. Extend the database security script for the manager.
