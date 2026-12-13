// Checks the screenshot rules against the real Supabase project with the anon key.
// Run:  node --env-file=.env tests/security/screenshots-rls.mjs
// Optional manager checks: also set MANAGER_EMAIL and MANAGER_PASSWORD.
// It creates two test users: delete them afterwards (Authentication -> Users).
import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: key } = process.env;
const { MANAGER_EMAIL, MANAGER_PASSWORD } = process.env;
if (!url || !key) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env');
  process.exit(1);
}

const BUCKET = 'screenshots';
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
  const email = `rls-test-ss-${label}-${Date.now()}@example.com`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password: crypto.randomUUID(),
    options: { data: { full_name: `SS Test ${label}`, department_id: departmentId } },
  });
  if (error || !data.session) stop(`Sign-up failed: ${error?.message ?? 'no session'}`);
  console.log(`      created test user ${email}`);
  return { supabase, id: data.user.id };
}

const a = await signUp('a');
const b = await signUp('b');

const values = {
  title: 'Screenshot test',
  problem: 'Testing the rules',
  ai_tool: 'Claude',
  department_id: departmentId,
  hours_saved_per_week: 1,
};

async function newUseCase(user) {
  const { data, error } = await user.supabase.from('use_cases').insert(values).select().single();
  if (error) stop(`Insert failed: ${error.message}`);
  return data;
}

const rowA = await newUseCase(a);
const rowB = await newUseCase(b);
const pathA = `${a.id}/${rowA.id}`;

// A 1x1 PNG, and a second, different content used for overwrite attempts.
const image = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const other = Buffer.concat([image, Buffer.from('changed')]);

const upload = (supabase, path, body = image, contentType = 'image/png') =>
  supabase.storage
    .from(BUCKET)
    .upload(path, new Blob([body], { type: contentType }), { upsert: true, contentType, cacheControl: '0' });
// The nonce skips cached copies, so each read shows what is stored right now.
const download = (supabase, path) =>
  supabase.storage.from(BUCKET).download(path, { cacheNonce: crypto.randomUUID() });
const remove = (supabase, path) => supabase.storage.from(BUCKET).remove([path]);
const size = async (supabase, path) => (await download(supabase, path)).data?.size;
const link = (user, id, value) =>
  user.supabase.from('use_cases').update({ image_path: value }).eq('id', id).select('id');

const first = await upload(a.supabase, pathA);
if (first.error) stop(`Upload failed: ${first.error.message}. Is the screenshots migration applied?`);
check('author can upload to own use case', true);
const linked = await link(a, rowA.id, pathA);
check('author can link the image', linked.data?.length === 1, linked.error?.message);
check('author can view it', (await size(a.supabase, pathA)) === image.length);

check('another employee cannot view it', Boolean((await download(b.supabase, pathA)).error), 'downloaded');
const listed = await b.supabase.storage.from(BUCKET).list(a.id);
check('another employee cannot list it', !listed.data?.length, 'file listed');
check('another employee cannot overwrite it', Boolean((await upload(b.supabase, pathA, other)).error));
await remove(b.supabase, pathA);
check('another employee cannot delete it', (await size(a.supabase, pathA)) === image.length);

const planted = await upload(b.supabase, `${a.id}/${rowB.id}`);
check('employee cannot upload into another folder', Boolean(planted.error), 'uploaded');
const foreign = await upload(b.supabase, `${b.id}/${rowA.id}`);
check('employee cannot upload for another employee\'s use case', Boolean(foreign.error), 'uploaded');
const extra = await upload(b.supabase, `${b.id}/extra`);
check('employee cannot upload extra files', Boolean(extra.error), 'uploaded');

const pointed = await link(b, rowB.id, pathA);
check('use case cannot point at another image', Boolean(pointed.error), 'linked');
const hijack = await link(b, rowA.id, null);
check('employee cannot unlink another employee\'s image', !hijack.data?.length, 'row updated');

check('anonymous cannot view it', Boolean((await download(anon, pathA)).error), 'downloaded');
const publicUrl = anon.storage.from(BUCKET).getPublicUrl(pathA).data.publicUrl;
check('there is no public link', !(await fetch(publicUrl)).ok);
check('anonymous cannot upload', Boolean((await upload(anon, pathA, other)).error), 'uploaded');

const text = await upload(a.supabase, pathA, Buffer.from('hello'), 'text/plain');
check('a file that is not PNG or JPG is refused', Boolean(text.error), 'uploaded');
const huge = await upload(a.supabase, pathA, Buffer.alloc(2 * 1024 * 1024 + 1));
check('a file over 2 MB is refused', Boolean(huge.error), 'uploaded');

const replaced = await upload(a.supabase, pathA, other);
const replacedSize = await size(a.supabase, pathA);
check(
  'author can replace the image',
  !replaced.error && replacedSize === other.length,
  replaced.error?.message ?? `read back ${replacedSize} bytes, expected ${other.length}`,
);

if (MANAGER_EMAIL && MANAGER_PASSWORD) {
  const manager = client();
  const login = await manager.auth.signInWithPassword({ email: MANAGER_EMAIL, password: MANAGER_PASSWORD });
  if (login.error) stop(`Manager login failed: ${login.error.message}`);

  check('manager can view it', (await size(manager, pathA)) === other.length);
  check('manager cannot overwrite it', Boolean((await upload(manager, pathA)).error), 'uploaded');
  await remove(manager, pathA);
  check('manager cannot delete it', (await size(a.supabase, pathA)) === other.length);
  const unlinked = await manager.from('use_cases').update({ image_path: null }).eq('id', rowA.id);
  check('manager cannot unlink it', Boolean(unlinked.error), 'no error');
} else {
  console.log('SKIP  manager checks (set MANAGER_EMAIL and MANAGER_PASSWORD)');
}

const unlinkOwn = await link(a, rowA.id, null);
await remove(a.supabase, pathA);
check(
  'author can remove the image',
  unlinkOwn.data?.length === 1 && Boolean((await download(a.supabase, pathA)).error),
  unlinkOwn.error?.message,
);

await a.supabase.from('use_cases').delete().eq('id', rowA.id);
await b.supabase.from('use_cases').delete().eq('id', rowB.id);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
