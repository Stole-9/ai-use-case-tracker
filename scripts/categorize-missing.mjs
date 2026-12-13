// Categorizes every use case that has no category yet. Safe to run again.
// Needs MANAGER_EMAIL and MANAGER_PASSWORD, and the deployed Edge Function.
// Run:  node --env-file=.env scripts/categorize-missing.mjs
import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
const { MANAGER_EMAIL, MANAGER_PASSWORD } = process.env;

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (!url || !key) stop('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
if (!MANAGER_EMAIL || !MANAGER_PASSWORD) stop('Set MANAGER_EMAIL and MANAGER_PASSWORD');

const supabase = createClient(url, key, { auth: { persistSession: false } });
const login = await supabase.auth.signInWithPassword({
  email: MANAGER_EMAIL,
  password: MANAGER_PASSWORD,
});
if (login.error) stop(`Manager login failed: ${login.error.message}`);

const { data: rows, error } = await supabase
  .from('use_cases')
  .select('id, title, problem')
  .is('category', null);
if (error) stop(`Could not read the use cases: ${error.message}`);
console.log(`${rows.length} use case(s) without a category`);

// A pause between calls stays clear of the free tier's per-minute limit.
const pause = () => new Promise((resolve) => setTimeout(resolve, 4000));
let failuresInARow = 0;
let done = 0;

for (const row of rows) {
  const result = await supabase.functions.invoke('categorize-use-case', {
    body: { useCaseId: row.id, title: row.title, problem: row.problem },
  });
  if (result.error) {
    const detail = await result.error.context?.json?.().catch(() => null);
    console.log(`FAILED  ${row.title} -> ${detail?.error ?? result.error.message}`);
    failuresInARow += 1;
    if (failuresInARow === 3) stop('Three failures in a row, stopping. Check the function logs.');
  } else {
    failuresInARow = 0;
    done += 1;
    console.log(`${result.data.category.padEnd(17)} ${row.title}`);
  }
  await pause();
}

console.log(`\nCategorized ${done} of ${rows.length}`);
process.exit(done === rows.length ? 0 : 1);
