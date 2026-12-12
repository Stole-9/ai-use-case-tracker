// Checks the database rules against the real Supabase project with the anon key.
// Run:  node --env-file=.env tests/security/auth-rls.mjs
// It creates two test users: delete them afterwards (Authentication -> Users).
import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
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

const anon = client();
const departments = await anon.from('departments').select('id, name');
check(
  'anonymous can read departments',
  !departments.error && departments.data.length > 0,
  departments.error?.message ?? 'no rows',
);
if (!departments.data?.length) process.exit(1);
const departmentId = departments.data[0].id;

const anonProfiles = await anon.from('profiles').select('id');
check('anonymous cannot read profiles', !anonProfiles.data?.length, 'rows returned');

const anonWrite = await anon.from('departments').insert({ name: `hack-${Date.now()}` });
check('anonymous cannot add a department', Boolean(anonWrite.error), 'insert succeeded');

async function signUp(label, metadata) {
  const supabase = client();
  const email = `rls-test-${label}-${Date.now()}@example.com`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password: crypto.randomUUID(),
    options: { data: metadata },
  });
  if (!error) console.log(`      created test user ${email}`);
  return { supabase, data, error };
}

const first = await signUp('a', {
  full_name: 'RLS Test A',
  department_id: departmentId,
  role: 'manager',
});
const second = await signUp('b', { full_name: 'RLS Test B', department_id: departmentId });
if (first.error || second.error || !first.data.session || !second.data.session) {
  console.error('Sign-up failed:', first.error?.message ?? second.error?.message);
  console.error('Is the migration applied and "Confirm email" turned off?');
  process.exit(1);
}

const userId = first.data.user.id;
const readOwn = () => first.supabase.from('profiles').select('role').eq('id', userId).single();

check('sign-up with role "manager" still gives employee', (await readOwn()).data?.role === 'employee');

await first.supabase.from('profiles').update({ role: 'manager' }).eq('id', userId);
check('user cannot change own role', (await readOwn()).data?.role === 'employee', 'role changed');

const visible = await first.supabase.from('profiles').select('id');
check(
  'user sees only their own profile',
  visible.data?.length === 1 && visible.data[0].id === userId,
  `${visible.data?.length} rows`,
);

const bad = await signUp('bad', {
  full_name: 'RLS Bad',
  department_id: '00000000-0000-0000-0000-000000000000',
});
check('sign-up with an unknown department fails', Boolean(bad.error), 'user was created');

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
