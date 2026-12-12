-- Sample use cases for the dashboard. Run in the Supabase SQL editor.
-- Departments come from the first migration. No accounts are created: the samples are
-- shared out between users who have already signed up (test accounts are skipped).
-- Safe to run twice: the ids are fixed, so existing samples are left alone.
do $$
declare
  authors uuid[];
begin
  select array_agg(p.id order by p.created_at) into authors
  from public.profiles p
  join auth.users u on u.id = p.id
  where u.email not like 'rls-test-%';

  if authors is null then
    raise exception 'No users yet. Sign up at least one user in the app, then run this again.';
  end if;

  insert into public.use_cases
    (id, user_id, title, problem, ai_tool, department_id,
     hours_saved_per_week, status, manager_comment, created_at)
  select
    ('00000000-0000-4000-a000-' || lpad(s.n::text, 12, '0'))::uuid,
    authors[1 + (s.n - 1) % array_length(authors, 1)],
    s.title, s.problem, s.ai_tool, d.id,
    s.hours, s.status, s.comment,
    now() - make_interval(days => s.n)
  from (values
    (1,  'Draft follow-up emails',         'Writing a follow-up after every sales call takes too long.',        'ChatGPT', 'Sales',     4.0, 'In use',   'Great result, share it with the team.'),
    (2,  'Summarise customer calls',       'Call notes are incomplete and written from memory.',                'Claude',  'Sales',     3.0, 'In use',   null),
    (3,  'Qualify incoming leads',         'Sorting new leads by priority is done by hand.',                    'Copilot', 'Sales',     2.5, 'Testing',  'Compare with the manual ranking for two weeks.'),
    (4,  'Campaign copy variations',       'We need several versions of each advert for testing.',              'ChatGPT', 'Marketing', 5.0, 'In use',   null),
    (5,  'Social media calendar',          'Planning posts for the month takes a full day.',                    'Gemini',  'Marketing', 2.0, 'In use',   null),
    (6,  'Generate product images',        'Waiting for a designer delays simple campaigns.',                   'Other',   'Marketing', 3.5, 'Rejected', 'Licensing of the images is not clear.'),
    (7,  'Explain budget differences',     'Writing comments on monthly budget differences is repetitive.',     'Claude',  'Finance',   3.0, 'In use',   null),
    (8,  'Excel formula helper',           'Complex spreadsheet formulas take a long time to build and check.', 'Copilot', 'Finance',   1.5, 'In use',   null),
    (9,  'Read supplier invoices',         'Invoice data is typed into the system by hand.',                    'Claude',  'Finance',   6.0, 'Testing',  null),
    (10, 'Write job descriptions',         'Each new position starts from an empty page.',                      'ChatGPT', 'HR',        2.0, 'In use',   null),
    (11, 'Answer policy questions',        'The same questions about leave and benefits arrive every week.',    'Copilot', 'HR',        3.0, 'Idea',     null),
    (12, 'Review pull requests',           'Simple mistakes are found late in code review.',                    'Claude',  'IT',        4.5, 'In use',   null),
    (13, 'Write unit tests',               'Tests are often skipped because writing them is slow.',             'Copilot', 'IT',        5.0, 'In use',   'Keep a developer reviewing the tests.'),
    (14, 'Sort helpdesk tickets',          'Tickets reach the wrong person and have to be forwarded.',          'Gemini',  'IT',        2.0, 'Idea',     null)
  ) as s (n, title, problem, ai_tool, department, hours, status, comment)
  join public.departments d on d.name = s.department
  on conflict (id) do nothing;
end $$;
