import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildPrompt,
  categorize,
  CATEGORIES as FUNCTION_CATEGORIES,
  parseCategory,
} from '../supabase/functions/categorize-use-case/category.js';
import App from '../src/App.jsx';
import { CATEGORIES } from '../src/lib/constants.js';
import { summarize } from '../src/lib/stats.js';

const fake = vi.hoisted(() => {
  const state = {};
  const session = { user: { id: 'user-1', email: 'test@example.com' } };
  const departments = [{ id: 'dep-1', name: 'Finance' }];

  function from(table) {
    const query = { action: 'select' };
    const result = () => {
      if (table === 'departments') return { data: departments, error: null };
      if (table === 'profiles') {
        return {
          data: { id: 'user-1', full_name: 'Test User', role: state.role, department_id: 'dep-1' },
          error: null,
        };
      }
      if (query.action !== 'select') return { data: [{ id: 'uc-1' }], error: null };
      return { data: query.one ? state.rows[0] : state.rows, error: null };
    };
    const builder = {
      select: () => builder,
      order: () => builder,
      eq: () => builder,
      insert: () => ((query.action = 'insert'), builder),
      update: () => ((query.action = 'update'), builder),
      single: () => ((query.one = true), builder),
      maybeSingle: () => ((query.one = true), builder),
      then: (resolve, reject) => Promise.resolve(result()).then(resolve, reject),
    };
    return builder;
  }

  const supabase = {
    auth: {
      onAuthStateChange: (callback) => {
        callback('INITIAL_SESSION', session);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    from,
    functions: { invoke: (name, options) => state.invoke(name, options) },
  };
  return { state, supabase };
});

vi.mock('../src/lib/supabase.js', () => ({ supabase: fake.supabase }));

const row = {
  id: 'uc-1',
  title: 'Draft offers',
  problem: 'Writing offers is slow',
  ai_tool: 'Claude',
  department_id: 'dep-1',
  hours_saved_per_week: 2,
  status: 'Idea',
  manager_comment: null,
  category: 'Writing',
  created_at: '2026-12-01T10:00:00Z',
  departments: { name: 'Finance' },
  author: { full_name: 'Ana' },
};

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const save = (user) => user.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => {
  Object.assign(fake.state, {
    role: 'employee',
    rows: [row],
    invoke: vi.fn(async () => ({ data: { category: 'Writing' }, error: null })),
  });
});

describe('calling the function from the app', () => {
  async function createUseCase() {
    const user = renderAt('/use-cases/new');
    await screen.findByRole('option', { name: 'Finance' });
    await user.type(screen.getByLabelText('Title'), ' Summaries ');
    await user.type(screen.getByLabelText('Problem it solves'), 'Long meetings');
    await user.selectOptions(screen.getByLabelText('AI tool used'), 'Copilot');
    await user.type(screen.getByLabelText('Hours saved per week'), '1');
    await save(user);
  }

  it('asks after a use case is created, with the saved text', async () => {
    await createUseCase();
    await screen.findByRole('heading', { name: 'My use cases' });
    expect(fake.state.invoke).toHaveBeenCalledWith('categorize-use-case', {
      body: { useCaseId: 'uc-1', title: 'Summaries', problem: 'Long meetings' },
    });
  });

  it('asks again after an edit', async () => {
    const user = renderAt('/use-cases/uc-1/edit');
    await user.type(await screen.findByLabelText('Title'), ' faster');
    await screen.findByRole('option', { name: 'Finance' });
    await save(user);

    await screen.findByRole('heading', { name: 'My use cases' });
    expect(fake.state.invoke.mock.calls[0][1].body.title).toBe('Draft offers faster');
  });

  it.each([
    ['rejects', () => Promise.reject(new Error('down'))],
    ['never answers', () => new Promise(() => {})],
  ])('saves even when the function %s', async (_name, invoke) => {
    fake.state.invoke = vi.fn(invoke);
    await createUseCase();
    expect(await screen.findByRole('heading', { name: 'My use cases' })).toBeInTheDocument();
  });
});

describe('the function', () => {
  let stored;
  let db;
  const input = { useCaseId: 'uc-1', title: 'Draft offers', problem: 'Writing offers is slow' };
  const answer = (category) => vi.fn(async () => JSON.stringify({ category }));

  beforeEach(() => {
    stored = { user_id: 'user-1', title: input.title, problem: input.problem, category: null };
    db = {
      getUseCase: vi.fn(async () => stored),
      isManager: vi.fn(async (id) => id === 'boss'),
      saveCategory: vi.fn(async () => true),
    };
  });

  it('saves a listed category for the author', async () => {
    const result = await categorize({ db, askModel: answer('Writing') }, 'user-1', input);
    expect(result).toEqual({ status: 200, body: { category: 'Writing' } });
    expect(db.saveCategory).toHaveBeenCalledWith('uc-1', input.title, input.problem, 'Writing');
  });

  it.each(['Poetry', 'writing', undefined])('never saves the answer %s', async (category) => {
    const result = await categorize({ db, askModel: answer(category) }, 'user-1', input);
    expect(result.status).toBe(502);
    expect(db.saveCategory).not.toHaveBeenCalled();
  });

  it('saves nothing when the AI service fails or talks nonsense', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const down = async () => Promise.reject(new Error('quota'));
    expect((await categorize({ db, askModel: down }, 'user-1', input)).status).toBe(502);
    expect(parseCategory('Writing')).toBeNull();
    expect(db.saveCategory).not.toHaveBeenCalled();
  });

  it('refuses another employee without asking the AI, but allows a manager', async () => {
    const askModel = answer('Coding');
    expect((await categorize({ db, askModel }, 'user-2', input)).status).toBe(404);
    expect(askModel).not.toHaveBeenCalled();
    expect((await categorize({ db, askModel }, 'boss', input)).status).toBe(200);
  });

  it('refuses text that is not the stored text, and missing fields', async () => {
    const askModel = answer('Coding');
    const changed = await categorize({ db, askModel }, 'user-1', { ...input, title: 'Write code' });
    expect(changed.status).toBe(409);
    expect((await categorize({ db, askModel }, 'user-1', null)).status).toBe(400);
    expect(askModel).not.toHaveBeenCalled();
  });

  it('does not ask again when there is already a category', async () => {
    stored.category = 'Research';
    const askModel = answer('Coding');
    const result = await categorize({ db, askModel }, 'user-1', input);
    expect(result.body).toEqual({ category: 'Research' });
    expect(askModel).not.toHaveBeenCalled();
  });

  it('keeps one list in the function, the app and the database', () => {
    expect(FUNCTION_CATEGORIES).toEqual(CATEGORIES);
    const migration = readFileSync('supabase/migrations/20261215000001_category.sql', 'utf8');
    CATEGORIES.forEach((category) => expect(migration).toContain(`'${category}'`));
    expect(buildPrompt('a', 'b')).toContain(CATEGORIES.join(', '));
  });
});

describe('showing categories', () => {
  it('counts every category, and the ones without', () => {
    const rows = [{ category: 'Coding' }, { category: 'Coding' }, { category: null }];
    const counts = summarize(rows, []).categoryCounts;
    expect(counts.map((c) => c.category)).toEqual([...CATEGORIES, 'Not categorized']);
    expect(counts.find((c) => c.category === 'Coding').count).toBe(2);
    expect(counts.at(-1).count).toBe(1);
    expect(summarize([{ category: 'Other' }], []).categoryCounts).toHaveLength(CATEGORIES.length);
  });

  it('shows the chart on the dashboard', async () => {
    fake.state.role = 'manager';
    renderAt('/dashboard');
    const chart = within(await screen.findByRole('list', { name: 'Use cases per category' }));
    expect(chart.getAllByRole('listitem')[0]).toHaveTextContent('Writing1');
  });

  it('shows the category on the employee and manager cards', async () => {
    renderAt('/');
    expect(await screen.findByTitle('Category')).toHaveTextContent('Writing');
  });

  it('shows the category to a manager on the review screen', async () => {
    fake.state.role = 'manager';
    renderAt('/review');
    const card = within(await screen.findByRole('article', { name: 'Draft offers' }));
    expect(card.getByTitle('Category')).toHaveTextContent('Writing');
  });
});
