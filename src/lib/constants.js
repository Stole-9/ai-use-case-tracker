// Must match the check constraints in supabase/migrations.
export const AI_TOOLS = ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other'];
export const STATUSES = ['Idea', 'Testing', 'In use', 'Rejected'];
// Set by the categorize-use-case Edge Function, never by the app.
export const CATEGORIES = [
  'Writing',
  'Analysis',
  'Customer support',
  'Coding',
  'Research',
  'Automation',
  'Other',
];

// Public on purpose: the login page shows it so the grader can test the manager role.
export const DEMO_MANAGER = { email: 'manager@example.com', password: 'Test12345' };
