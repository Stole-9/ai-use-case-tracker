// Checks the use_cases rules against the real Supabase project with the anon key.
// Run:  node --env-file=.env tests/security/use-cases-rls.mjs
// Optional manager checks: also set MANAGER_EMAIL and MANAGER_PASSWORD.
// It creates two test users: delete them afterwards (Authentication -> Users).
import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
const { MANAGER_EMAIL, MANAGER_PASSWORD } = process.env;
if (!url || !key) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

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
if (!departments?.length) stop('Cannot read departments. Is the first migration applied?');
const departmentId = departments[0].id;

async function signUp(label) {
  const supabase = client();
  const email = `rls-test-uc-${label}-${Date.now()}@example.com`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password: crypto.randomUUID(),
    options: { data: { full_name: `UC Test ${label}`, department_id: departmentId } },
  });
  if (error || !data.session) stop(`Sign-up failed: ${error?.message ?? 'no session'}`);
  console.log(`      created test user ${email}`);
  return { supabase, id: data.user.id };
}

const a = await signUp('a');
const b = await signUp('b');

const values = {
  title: 'RLS test',
  problem: 'Testing the rules',
  ai_tool: 'Claude',
  department_id: departmentId,
  hours_saved_per_week: 1,
};

const created = await a.supabase.from('use_cases').insert(values).select().single();
if (created.error) stop(`Insert failed: ${created.error.message}. Is the use_cases migration applied?`);
const row = created.data;
check('new use case is Idea and belongs to the author', row.status === 'Idea' && row.user_id === a.id);

const readRow = () => a.supabase.from('use_cases').select().eq('id', row.id).single();

const otherRead = await b.supabase.from('use_cases').select().eq('id', row.id);
check('employee cannot read another employee\'s use case', !otherRead.data?.length, 'row returned');

await b.supabase.from('use_cases').update({ title: 'Hacked' }).eq('id', row.id);
check('employee cannot edit another employee\'s use case', (await readRow()).data?.title === 'RLS test');

await b.supabase.from('use_cases').delete().eq('id', row.id);
check('employee cannot delete another employee\'s use case', Boolean((await readRow()).data));

const forged = await b.supabase.from('use_cases').insert({ ...values, user_id: a.id });
check('employee cannot create a use case for someone else', Boolean(forged.error), 'insert succeeded');

const inUse = await a.supabase.from('use_cases').insert({ ...values, status: 'In use' });
check('employee cannot create with status "In use"', Boolean(inUse.error), 'insert succeeded');

const commented = await a.supabase.from('use_cases').insert({ ...values, manager_comment: 'Great' });
check('employee cannot create with a manager comment', Boolean(commented.error), 'insert succeeded');

const status = await a.supabase.from('use_cases').update({ status: 'In use' }).eq('id', row.id);
check('employee cannot change own status', Boolean(status.error), 'no error');

const comment = await a.supabase.from('use_cases').update({ manager_comment: 'Great' }).eq('id', row.id);
check('employee cannot change own manager comment', Boolean(comment.error), 'no error');

const unchanged = (await readRow()).data;
check('status and comment are unchanged', unchanged?.status === 'Idea' && !unchanged?.manager_comment);

const moved = await a.supabase.from('use_cases').update({ user_id: b.id }).eq('id', row.id);
check('employee cannot give a use case to someone else', Boolean(moved.error), 'no error');

const negative = await a.supabase.from('use_cases').insert({ ...values, hours_saved_per_week: -1 });
check('negative hours are rejected', Boolean(negative.error), 'insert succeeded');

const edited = await a.supabase.from('use_cases').update({ title: 'Edited' }).eq('id', row.id).select();
check(
  'author can edit, and updated_at moves',
  edited.data?.[0]?.title === 'Edited' && edited.data[0].updated_at !== row.updated_at,
  edited.error?.message,
);

const anonRead = await anon.from('use_cases').select('id');
check('anonymous cannot read use cases', !anonRead.data?.length, 'rows returned');

if (MANAGER_EMAIL && MANAGER_PASSWORD) {
  const manager = client();
  const login = await manager.auth.signInWithPassword({
    email: MANAGER_EMAIL,
    password: MANAGER_PASSWORD,
  });
  if (login.error) stop(`Manager login failed: ${login.error.message}`);

  const seen = await manager.from('use_cases').select().eq('id', row.id);
  check('manager can read an employee\'s use case', seen.data?.length === 1, seen.error?.message);

  const named = await manager
    .from('use_cases')
    .select('author:profiles(full_name)')
    .eq('id', row.id)
    .single();
  check('manager can read the author\'s name', named.data?.author?.full_name === 'UC Test a', named.error?.message);

  const review = await manager
    .from('use_cases')
    .update({ status: 'Testing', manager_comment: 'Checked' })
    .eq('id', row.id)
    .select();
  check('manager can change status and comment', review.data?.[0]?.status === 'Testing', review.error?.message);

  const rewrite = await manager.from('use_cases').update({ title: 'Rewritten' }).eq('id', row.id);
  check('manager cannot rewrite an employee\'s text', Boolean(rewrite.error), 'no error');

  await manager.from('use_cases').delete().eq('id', row.id);
  check('manager cannot delete an employee\'s use case', Boolean((await readRow()).data));
} else {
  console.log('SKIP  manager checks (set MANAGER_EMAIL and MANAGER_PASSWORD)');
}

const removed = await a.supabase.from('use_cases').delete().eq('id', row.id).select('id');
check('author can delete own use case', removed.data?.length === 1, removed.error?.message);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
