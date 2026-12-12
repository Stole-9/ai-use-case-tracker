import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';
import { formatNumber, summarize } from '../src/lib/stats.js';

const fake = vi.hoisted(() => {
  const state = { role: 'manager', rows: [], listError: null };
  const session = { user: { id: 'boss', email: 'boss@example.com' } };
  const departments = [
    { id: 'dep-1', name: 'Finance' },
    { id: 'dep-2', name: 'Sales' },
  ];

  function from(table) {
    const result = () => {
      if (table === 'departments') return { data: departments, error: null };
      if (table === 'profiles') {
        return { data: { id: 'boss', full_name: 'The Boss', role: state.role }, error: null };
      }
      return { data: state.listError ? null : state.rows, error: state.listError };
    };
    const builder = {
      select: () => builder,
      order: () => builder,
      eq: () => builder,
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
  return { state, supabase, departments };
});

vi.mock('../src/lib/supabase.js', () => ({ supabase: fake.supabase }));

const row = (ai_tool, status, hours_saved_per_week, department_id) => ({
  ai_tool,
  status,
  hours_saved_per_week,
  department_id,
});

const rows = [
  row('Claude', 'In use', 0.1, 'dep-1'),
  row('Claude', 'In use', 0.2, 'dep-1'),
  row('Copilot', 'In use', 4, 'dep-2'),
  row('Claude', 'Idea', 10, 'dep-2'),
  row('ChatGPT', 'Testing', 7, 'dep-2'),
  row('Copilot', 'Rejected', 3, 'dep-1'),
];

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );

const group = (name) => screen.getByRole('group', { name });

beforeEach(() => Object.assign(fake.state, { role: 'manager', rows, listError: null }));

describe('summarize', () => {
  const stats = summarize(rows, fake.departments);

  it('counts hours only for use cases In use', () => {
    expect(formatNumber(stats.totalHours)).toBe('4.3');
    expect(stats.departments.map((d) => [d.name, formatNumber(d.hours), d.inUseCount])).toEqual([
      ['Finance', '0.3', 2],
      ['Sales', '4', 1],
    ]);
    expect(stats.pipelineCount).toBe(2);
  });

  it('counts statuses and sorts the tools', () => {
    expect(stats.statusCounts.map((s) => s.count)).toEqual([1, 1, 3, 1]);
    expect(stats.toolCounts).toEqual([
      { tool: 'Claude', count: 3 },
      { tool: 'Copilot', count: 2 },
      { tool: 'ChatGPT', count: 1 },
    ]);
  });

  it('handles no use cases', () => {
    const empty = summarize([], fake.departments);
    expect(empty).toMatchObject({ total: 0, totalHours: 0, averageHours: null, toolCounts: [] });
    expect(empty.statusCounts.map((s) => s.count)).toEqual([0, 0, 0, 0]);
  });
});

describe('dashboard page', () => {
  it('shows the figures and charts to a manager', async () => {
    renderAt('/dashboard');
    expect(await screen.findByRole('group', { name: 'Hours saved per week' })).toHaveTextContent('4.3');
    expect(group('In use')).toHaveTextContent('3of 6 use cases');
    expect(group('In pipeline')).toHaveTextContent('2');

    const tools = within(screen.getByRole('list', { name: 'Use cases per AI tool' }));
    expect(tools.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Claude3',
      'Copilot2',
      'ChatGPT1',
    ]);
    expect(screen.getByRole('img', { name: 'Share of saved hours by department' })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Sales/ })).toHaveTextContent('Sales41');
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('shows empty states when nothing is In use', async () => {
    fake.state.rows = [];
    renderAt('/dashboard');
    expect(await screen.findByText('No use cases yet.')).toBeInTheDocument();
    expect(screen.getByText(/No hours yet/)).toBeInTheDocument();
    expect(group('Average hours')).toHaveTextContent('–');
  });

  it('shows a load error and no figures', async () => {
    fake.state.listError = { message: 'boom' };
    renderAt('/dashboard');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the dashboard');
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('sends employees home and hides the link', async () => {
    fake.state.role = 'employee';
    fake.state.rows = [];
    renderAt('/dashboard');
    expect(await screen.findByRole('heading', { name: 'My use cases' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).not.toBeInTheDocument();
  });
});
