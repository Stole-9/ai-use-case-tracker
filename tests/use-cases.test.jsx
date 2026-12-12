import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';

const fake = vi.hoisted(() => {
  const state = { rows: [], listError: null, calls: [] };
  const session = { user: { id: 'user-1', email: 'test@example.com' } };
  const profile = { id: 'user-1', full_name: 'Test User', role: 'employee', department_id: 'dep-2' };
  const departments = [
    { id: 'dep-1', name: 'Finance' },
    { id: 'dep-2', name: 'Sales' },
  ];

  // Minimal stand-in for the supabase-js query builder: records the calls and
  // resolves to a result when awaited.
  function from(table) {
    const query = { table, action: 'select', filters: {} };
    const result = () => {
      state.calls.push(query);
      if (table === 'departments') return { data: departments, error: null };
      if (table === 'profiles') return { data: profile, error: null };
      if (query.action !== 'select') return { data: [{ id: 'uc-1' }], error: null };
      if (query.one) return { data: state.rows[0] ?? null, error: null };
      return { data: state.listError ? null : state.rows, error: state.listError };
    };
    const builder = {
      select: () => builder,
      order: (column, options) => ((query.order = [column, options]), builder),
      eq: (column, value) => ((query.filters[column] = value), builder),
      insert: (values) => (Object.assign(query, { action: 'insert', values }), builder),
      update: (values) => (Object.assign(query, { action: 'update', values }), builder),
      delete: () => ((query.action = 'delete'), builder),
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
  hours_saved_per_week: 2.5,
  status: 'Testing',
  manager_comment: 'Looks promising',
};

const callsFor = (action) =>
  fake.state.calls.filter((call) => call.table === 'use_cases' && call.action === action);

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  fake.state.rows = [row];
  fake.state.listError = null;
  fake.state.calls = [];
});

afterEach(() => vi.restoreAllMocks());

describe('my use cases list', () => {
  it('shows only the own rows, newest first, with status and comment', async () => {
    renderAt('/');
    expect(await screen.findByText('Draft offers')).toBeInTheDocument();
    expect(screen.getByText('Testing')).toBeInTheDocument();
    expect(screen.getByText('Looks promising')).toBeInTheDocument();

    const [list] = callsFor('select');
    expect(list.filters).toEqual({ user_id: 'user-1' });
    expect(list.order).toEqual(['created_at', { ascending: false }]);
  });

  it('shows an empty state', async () => {
    fake.state.rows = [];
    renderAt('/');
    expect(await screen.findByText(/no use cases yet/)).toBeInTheDocument();
  });

  it('shows a load error', async () => {
    fake.state.listError = { message: 'boom' };
    renderAt('/');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your use cases');
  });

  it('deletes only after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = renderAt('/');
    const button = await screen.findByRole('button', { name: 'Delete' });

    await user.click(button);
    expect(callsFor('delete')).toHaveLength(0);

    confirm.mockReturnValue(true);
    await user.click(button);
    expect(callsFor('delete')[0].filters).toEqual({ id: 'uc-1' });
    expect(screen.queryByText('Draft offers')).not.toBeInTheDocument();
  });
});

describe('use case form', () => {
  it('validates required fields and negative hours', async () => {
    const user = renderAt('/use-cases/new');
    await user.type(screen.getByLabelText('Hours saved per week'), '-1');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('Enter a title.')).toBeInTheDocument();
    expect(screen.getByText('Describe the problem it solves.')).toBeInTheDocument();
    expect(screen.getByText('Choose an AI tool.')).toBeInTheDocument();
    expect(screen.getByText('Enter a number of hours, 0 or more.')).toBeInTheDocument();
    expect(callsFor('insert')).toHaveLength(0);
  });

  it('creates with only the five fields and the own department preselected', async () => {
    const user = renderAt('/use-cases/new');
    await screen.findByRole('option', { name: 'Sales' });
    await user.type(screen.getByLabelText('Title'), '  Summaries ');
    await user.type(screen.getByLabelText('Problem it solves'), 'Long meetings');
    await user.selectOptions(screen.getByLabelText('AI tool used'), 'Copilot');
    await user.type(screen.getByLabelText('Hours saved per week'), '1.5');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(callsFor('insert')[0].values).toEqual({
      title: 'Summaries',
      problem: 'Long meetings',
      ai_tool: 'Copilot',
      department_id: 'dep-2',
      hours_saved_per_week: 1.5,
    });
  });

  it('prefills the edit form and never sends status or comment', async () => {
    const user = renderAt('/use-cases/uc-1/edit');
    const title = await screen.findByLabelText('Title');
    await screen.findByRole('option', { name: 'Finance' });
    expect(title).toHaveValue('Draft offers');
    expect(screen.getByLabelText('Department')).toHaveValue('dep-1');
    expect(screen.getByText(/Looks promising/)).toBeInTheDocument();

    await user.type(title, ' faster');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const [update] = callsFor('update');
    expect(update.filters).toEqual({ id: 'uc-1' });
    expect(update.values.title).toBe('Draft offers faster');
    expect(update.values).not.toHaveProperty('status');
    expect(update.values).not.toHaveProperty('manager_comment');
  });

  it('says not found for a use case that is not yours', async () => {
    fake.state.rows = [];
    renderAt('/use-cases/other/edit');
    expect(await screen.findByRole('alert')).toHaveTextContent('Use case not found.');
  });
});
