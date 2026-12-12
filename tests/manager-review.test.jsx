import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';

const fake = vi.hoisted(() => {
  const state = { role: 'manager', rows: [], listError: null, updateResult: null, updates: [] };
  const session = { user: { id: 'boss', email: 'boss@example.com' } };
  const departments = [
    { id: 'dep-1', name: 'Finance' },
    { id: 'dep-2', name: 'Sales' },
  ];

  function from(table) {
    const query = { filters: {} };
    const result = () => {
      if (table === 'departments') return { data: departments, error: null };
      if (table === 'profiles') {
        return { data: { id: 'boss', full_name: 'The Boss', role: state.role }, error: null };
      }
      if (query.values) {
        state.updates.push(query);
        return state.updateResult ?? { data: [{ id: query.filters.id }], error: null };
      }
      return { data: state.listError ? null : state.rows, error: state.listError };
    };
    const builder = {
      select: () => builder,
      order: () => builder,
      eq: (column, value) => ((query.filters[column] = value), builder),
      update: (values) => ((query.values = values), builder),
      single: () => builder,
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

const useCase = (id, title, author, departmentId, status, comment = null) => ({
  id,
  title,
  problem: `Problem of ${title}`,
  ai_tool: 'Claude',
  department_id: departmentId,
  hours_saved_per_week: 2,
  status,
  manager_comment: comment,
  created_at: '2026-12-01T10:00:00Z',
  departments: { name: departmentId === 'dep-1' ? 'Finance' : 'Sales' },
  author: { full_name: author },
});

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const card = (title) => screen.getByRole('article', { name: title });
const titles = () =>
  screen.queryAllByRole('article').map((article) => article.getAttribute('aria-label'));

beforeEach(() => {
  Object.assign(fake.state, {
    role: 'manager',
    listError: null,
    updateResult: null,
    updates: [],
    rows: [
      useCase('1', 'Invoices', 'Ana', 'dep-1', 'Idea'),
      useCase('2', 'Offers', 'Boris', 'dep-2', 'Idea'),
      useCase('3', 'Leads', 'Boris', 'dep-2', 'In use', 'Good'),
    ],
  });
});

describe('manager review list', () => {
  it('shows every use case with the author and a link in the header', async () => {
    renderAt('/review');
    expect(await screen.findByRole('article', { name: 'Invoices' })).toHaveTextContent('Ana');
    expect(titles()).toEqual(['Invoices', 'Offers', 'Leads']);
    expect(screen.getByRole('link', { name: 'Review' })).toBeInTheDocument();
  });

  it('filters by status and department together', async () => {
    const user = renderAt('/review');
    await screen.findByRole('article', { name: 'Invoices' });
    await screen.findByRole('option', { name: 'Sales' });

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'Idea');
    expect(titles()).toEqual(['Invoices', 'Offers']);

    await user.selectOptions(screen.getByLabelText('Filter by department'), 'dep-2');
    expect(titles()).toEqual(['Offers']);
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'Rejected');
    expect(screen.getByText('No use cases match these filters.')).toBeInTheDocument();
  });

  it('shows a load error', async () => {
    fake.state.listError = { message: 'boom' };
    renderAt('/review');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the use cases');
  });
});

describe('saving a review', () => {
  it('sends only the changed status and comment', async () => {
    const user = renderAt('/review');
    const offers = within(await screen.findByRole('article', { name: 'Offers' }));
    const save = offers.getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();

    await user.selectOptions(offers.getByLabelText('Status'), 'Testing');
    await user.type(offers.getByLabelText('Manager comment'), '  Try it ');
    await user.click(save);

    expect(fake.state.updates[0].filters).toEqual({ id: '2' });
    expect(fake.state.updates[0].values).toEqual({ status: 'Testing', manager_comment: 'Try it' });
    expect(save).toBeDisabled();
  });

  it('stores a cleared comment as none', async () => {
    const user = renderAt('/review');
    const leads = within(await screen.findByRole('article', { name: 'Leads' }));
    await user.clear(leads.getByLabelText('Manager comment'));
    await user.click(leads.getByRole('button', { name: 'Save' }));

    expect(fake.state.updates[0].values).toEqual({ manager_comment: null });
  });

  it('keeps the typed text when saving fails', async () => {
    fake.state.updateResult = { data: null, error: { message: 'boom' } };
    const user = renderAt('/review');
    await screen.findByRole('article', { name: 'Offers' });
    const offers = within(card('Offers'));
    await user.type(offers.getByLabelText('Manager comment'), 'Keep me');
    await user.click(offers.getByRole('button', { name: 'Save' }));

    expect(offers.getByRole('alert')).toHaveTextContent('Could not save');
    expect(offers.getByLabelText('Manager comment')).toHaveValue('Keep me');
  });
});

describe('employees', () => {
  it('are sent home and see no review link', async () => {
    fake.state.role = 'employee';
    fake.state.rows = [];
    renderAt('/review');

    expect(await screen.findByRole('heading', { name: 'My use cases' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Review' })).not.toBeInTheDocument();
  });
});
