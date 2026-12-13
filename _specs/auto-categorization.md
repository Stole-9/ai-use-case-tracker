# Spec for auto-categorization

branch: claude/feature/auto-categorization

## Summary
Stretch goal 1. When an employee creates a use case, a server function asks an AI model which category it belongs to, based on its title and problem, and the answer is saved with the use case. The manager dashboard shows how many use cases fall in each category. We use Google's Gemini on its free tier.

## Functional Requirements
- Use cases get a `category` column
- The category is always one of: Writing, Analysis, Customer support, Coding, Research, Automation, Other
- An Edge Function `categorize-use-case` receives the title and problem, calls the Gemini API and returns one category from that list
- It is called after a use case is created, and the result is saved in the `category` column
- The API key is stored as a Supabase secret and never appears in the frontend or the repository
- The function is deployed with the Supabase CLI and its code is kept in `supabase/functions/`
- The dashboard shows the number of use cases per category

## Possible Edge Cases 
- The AI service is down, slow, or over the free tier limit
- The AI answers with something that is not in the list
- The title or problem contains instructions meant to steer the AI
- A very long title or problem
- The employee leaves the page before the category arrives
- Someone who is not logged in calls the function
- A logged-in user calls the function many times in a row
- Use cases that existed before this feature have no category
- An employee edits the title or problem after the category was set
- Someone tries to set the category directly from the browser console

## Acceptance Criteria 
- A newly created use case gets a category from the list
- Creating a use case still works when categorization fails
- The API key is not in the repository or in the built website
- Visitors who are not logged in cannot use the function
- The dashboard shows the number of use cases per category
- The category column never holds a value outside the list

## Open Questions 
To be decided in the plan; the course requirements do not specify them.
- Who may write the category: only the server function, or also the employee's browser? Explain the options before writing any protection code.
- What happens when categorization fails: stays empty, becomes Other, or can be retried?
- Is the category set again when the title or problem changes?
- Are existing use cases categorized too?
- Is the category shown anywhere besides the dashboard?
- Which Gemini model is used?

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- The function is called after a new use case is created
- Saving succeeds even when the function fails
- An answer outside the list is never saved
- The dashboard counts use cases per category, including ones without a category
- Security, against the real project: an anonymous caller is refused, and the category cannot be set in ways the plan forbids
