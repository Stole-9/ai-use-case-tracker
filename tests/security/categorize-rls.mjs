// Checks the category rules and the deployed categorize-use-case function against
// the real Supabase project with the anon key.
// Run:  node --env-file=.env tests/security/categorize-rls.mjs
// Optional manager checks: also set MANAGER_EMAIL and MANAGER_PASSWORD.
// It creates two test users: delete them afterwards (Authentication -> Users).
// It makes up to two Gemini calls.
import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
const { MANAGER_EMAIL, MANAGER_PASSWORD } = process.env;
if (!url || !key) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

const CATEGORIES = ['Writing', 'Analysis', 'Customer support', 'Coding', 'Research', 'Automation', 'Other'];
const client = () => createClient(url, key, { auth: { persistSession: false } });
let failed = 0;

function check(name, passed, detail) {
  if (!passed) failed += 1;
  console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${passed || !detail ? '' : ` -> ${detail}`}`);
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

const anon = client();
const { data: departments } = await anon.from('departments').select('id').limit(1);
if (!departments?.length) stop('Cannot read departments.');
const departmentId = departments[0].id;

async function signUp(label) {
  const supabase = client();
  const email = `rls-test-cat-${label}-${Date.now()}@example.com`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password: crypto.randomUUID(),
    options: { data: { full_name: `Cat Test ${label}`, department_id: departmentId } },
  });
  if (error || !data.session) stop(`Sign-up failed: ${error?.message ?? 'no session'}`);
  console.log(`      created test user ${email}`);
  return { supabase, id: data.user.id };
}

const a = await signUp('a');
const b = await signUp('b');

const values = {
  title: 'Fix a failing unit test',
  problem: 'Finding the bug in our JavaScript code takes hours',
  ai_tool: 'Claude',
  department_id: departmentId,
  hours_saved_per_week: 1,
};
const { data: row, error: insertError } = await a.supabase.from('use_cases').insert(values).select().single();
if (insertError) stop(`Insert failed: ${insertError.message}`);

const read = async () => (await a.supabase.from('use_cases').select().eq('id', row.id).single()).data;
if (!('category' in row)) stop('No category column. Is the category migration applied?');

const input = { useCaseId: row.id, title: row.title, problem: row.problem };
async function invoke(supabase, body = input) {
  const { data, error } = await supabase.functions.invoke('categorize-use-case', { body });
  if (!error) return { status: 200, data };
  const detail = await error.context?.json?.().catch(() => null);
  return { status: error.context?.status, detail: detail?.error ?? error.message };
}

const insertWith = await a.supabase.from('use_cases').insert({ ...values, category: 'Coding' });
check('employee cannot create with a category', Boolean(insertWith.error), 'insert succeeded');
const setOwn = await a.supabase.from('use_cases').update({ category: 'Coding' }).eq('id', row.id);
check('employee cannot set own category', Boolean(setOwn.error), 'no error');
const rpc = await a.supabase.rpc('set_use_case_category', {
  use_case_id: row.id,
  expected_title: row.title,
  expected_problem: row.problem,
  new_category: 'Coding',
});
check('employee cannot call the database save function', Boolean(rpc.error), 'no error');
check('category is still empty', (await read()).category === null);

const anonymous = await invoke(anon);
check('anonymous cannot use the function', anonymous.status === 401, `${anonymous.status} ${anonymous.detail}`);
const stranger = await invoke(b.supabase);
check('another employee is refused', stranger.status === 404, `${stranger.status} ${stranger.detail}`);
const fake = await invoke(a.supabase, { ...input, title: 'Write a poem' });
check('text that is not the stored text is refused', fake.status === 409, `${fake.status} ${fake.detail}`);
check('category is still empty after refused calls', (await read()).category === null);

const real = await invoke(a.supabase);
check(
  'author gets a category from the list, and it is saved',
  CATEGORIES.includes(real.data?.category) && (await read()).category === real.data.category,
  `${real.status} ${real.detail ?? ''}`,
);
if (real.status !== 200) console.log('      see Edge Functions -> categorize-use-case -> Logs in Supabase');

const changeOwn = await a.supabase
  .from('use_cases')
  .update({ category: real.data?.category === 'Other' ? 'Coding' : 'Other' })
  .eq('id', row.id);
check('employee cannot change the saved category', Boolean(changeOwn.error), 'no error');

await a.supabase.from('use_cases').update({ hours_saved_per_week: 2 }).eq('id', row.id);
check('editing hours keeps the category', (await read()).category === (real.data?.category ?? null));
await a.supabase.from('use_cases').update({ title: 'Edited title' }).eq('id', row.id);
check('changing the title clears the category', (await read()).category === null);

if (MANAGER_EMAIL && MANAGER_PASSWORD) {
  const manager = client();
  const login = await manager.auth.signInWithPassword({ email: MANAGER_EMAIL, password: MANAGER_PASSWORD });
  if (login.error) stop(`Manager login failed: ${login.error.message}`);

  const set = await manager.from('use_cases').update({ category: 'Coding' }).eq('id', row.id);
  check('manager cannot set the category directly', Boolean(set.error), 'no error');
  const asked = await invoke(manager, { ...input, title: 'Edited title' });
  check('manager can ask for a missing category', asked.status === 200, `${asked.status} ${asked.detail}`);
} else {
  console.log('SKIP  manager checks (set MANAGER_EMAIL and MANAGER_PASSWORD)');
}

await a.supabase.from('use_cases').delete().eq('id', row.id);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
