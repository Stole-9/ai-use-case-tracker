# Spec for screenshot-attachment

branch: claude/feature/screenshot-attachment

## Summary
Stretch goal 2. An employee can attach one image, such as a screenshot of the AI tool in action, to their own use case. The image is stored privately: only the author and managers can view it. As with the rest of the app, this rule is enforced in the database and storage layer, not only in the interface.

## Functional Requirements
- An employee can attach one image to their own use case
- A use case has at most one image
- The image is stored in a private Supabase Storage bucket, not a public one
- The author can view the image of their own use case
- A manager can view the image of any use case
- Nobody else can view it: not another employee, and not a visitor who is not logged in
- The bucket and its access policies are part of the database migrations, so they can be rebuilt from the code
- The link between a use case and its image is saved with the use case
- The image is optional: use cases without one keep working as they do today

## Possible Edge Cases 
- The chosen file is not an image
- The chosen file is very large
- The upload fails after the use case has already been saved, or the other way round
- A use case with an image is deleted
- An employee attaches a new image to a use case that already has one
- An employee tries to attach an image to another employee's use case
- An employee tries to point their own use case at another employee's image
- A link to a private image is copied and opened by someone else, or opened later after it has expired
- The image is missing from storage although the use case refers to it
- Large or unusually shaped images on a phone screen

## Acceptance Criteria 
- An employee can create or edit their own use case with one image attached, and see that image afterwards
- A manager can see the image of any employee's use case
- Another employee cannot view, replace or delete the image, even from the browser console
- A visitor who is not logged in cannot view the image
- An employee cannot attach an image to a use case that is not theirs
- The bucket is private
- Use cases without an image look and behave as before

## Open Questions 
To be decided in the plan; the course requirements do not specify them.
- Which image types are accepted, and what is the maximum size?
- Can the author replace or remove the image after saving?
- When a use case is deleted, is its image deleted too?
- Where is the image shown: the employee's list, the edit form, the manager's review screen? As a thumbnail or full size?
- What is the name of the column that links a use case to its image?
- How is access protected? Explain the options before writing any protection code.

## Testing Guidelines
Create a test file(s) in the ./tests folder for the new feature and create meaningful tests for the following cases, without going too heavy:
- An image can be attached when creating a use case
- A use case can be saved without an image
- A file that is not allowed is rejected with a message
- A failed upload shows an error to the user
- The image is shown to the author and on the manager's screen
- Security, against the real database: the author and a manager can view the image; another employee and an anonymous visitor cannot; an employee cannot upload, replace or delete an image on another employee's use case
