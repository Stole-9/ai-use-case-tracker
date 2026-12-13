// Edge Function categorize-use-case: asks Gemini for the category of a use case
// and saves it. Deploy: supabase functions deploy categorize-use-case
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { GoogleGenAI } from 'npm:@google/genai@3';
import { categorize, MODEL, RESPONSE_SCHEMA } from './category.js';

const TIMEOUT_MS = 10_000;

// Provided by Supabase inside Edge Functions. It is never written in a file.
function serverKey(): string {
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  return keys.default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
}

async function askModel(prompt: string): Promise<string> {
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) throw new Error('The GEMINI_API_KEY secret is not set');

  const ai = new GoogleGenAI({ apiKey });
  let timer: number | undefined;
  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model: MODEL,
        input: prompt,
        response_format: { type: 'text', mime_type: 'application/json', schema: RESPONSE_SCHEMA },
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Gemini took too long')), TIMEOUT_MS);
      }),
    ]);
    return interaction.output_text ?? '';
  } finally {
    clearTimeout(timer);
  }
}

function database(admin: ReturnType<typeof createClient>) {
  const unwrap = <T>({ data, error }: { data: T; error: unknown }) => {
    if (error) throw error;
    return data;
  };
  return {
    getUseCase: async (id: string) =>
      unwrap(
        await admin.from('use_cases').select('user_id, title, problem, category').eq('id', id).maybeSingle(),
      ),
    isManager: async (userId: string) =>
      unwrap(await admin.from('profiles').select('role').eq('id', userId).maybeSingle())?.role === 'manager',
    saveCategory: async (id: string, title: string, problem: string, category: string) =>
      unwrap(
        await admin.rpc('set_use_case_category', {
          use_case_id: id,
          expected_title: title,
          expected_problem: problem,
          new_category: category,
        }),
      ) === true,
  };
}

const json = (status: number, body: unknown) => Response.json(body, { status, headers: corsHeaders });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json(405, { error: 'Use POST' });

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
      auth: { persistSession: false },
    });

    // Only logged-in users. The public key alone is not a user.
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    const { data } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!data.user) return json(401, { error: 'Log in first' });

    const input = await request.json().catch(() => null);
    const result = await categorize({ db: database(admin), askModel }, data.user.id, input);
    return json(result.status, result.body);
  } catch (error) {
    console.error('categorize-use-case failed:', (error as Error)?.message);
    return json(500, { error: 'Could not categorize' });
  }
});
