# Spec for dashboard

branch: claude/feature/dashboard

## Summary
A manager-only dashboard that shows the impact of AI use in the company, with charts.
It follows the "Soft Modern" style in `Design.md`. Ten or more sample use cases make the
numbers meaningful.

## Functional Requirements
- Total hours saved per week, counting only use cases with status `In use`
- Number of use cases per status (`Idea`, `Testing`, `In use`, `Rejected`)
- Hours saved per week by department (`In use` only, stated on the page)
- The most used AI tools, most used first
- Charts are required
- Only managers can open the dashboard
- At least 10 sample use cases across at least 3 departments

## Possible Edge Cases
- There are no use cases, or none is `In use`
- A department has no hours
- Hours with decimals
- The data cannot be loaded
- An employee opens the dashboard address directly

## Acceptance Criteria
- The totals match what the Review page shows
- Changing a status to or from `In use` changes the hours after reloading the dashboard
- Every chart value is also readable as text
- Employees see no dashboard link and are sent away from the page

## Open Questions
- None. The restyle of the other screens is a separate feature.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- The calculations (only `In use` hours, counts, ordering, decimals, empty data)
- The page shows the numbers, empty state and load error
- Employees cannot reach the dashboard
