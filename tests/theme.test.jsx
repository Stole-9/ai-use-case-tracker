import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';

const fake = vi.hoisted(() => {
  const state = { session: null, role: 'employee' };

  function from(table) {
    const result = () => ({
      data: table === 'profiles' ? { id: 'u', full_name: 'Ana Smith', role: state.role } : [],
      error: null,
    });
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
        callback('INITIAL_SESSION', state.session);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    from,
  };
  return { state, supabase };
});

vi.mock('../src/lib/supabase.js', () => ({ supabase: fake.supabase }));

const renderAt = (path) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
  return userEvent.setup();
};

const root = document.documentElement;
const session = { user: { id: 'u', email: 'a@example.com' } };
const systemPrefersDark = (matches) => vi.stubGlobal('matchMedia', () => ({ matches }));

beforeEach(() => {
  const store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  });
  systemPrefersDark(false);
  root.classList.remove('dark');
  Object.assign(fake.state, { session: null, role: 'employee' });
});

afterEach(() => vi.unstubAllGlobals());

describe('dark mode', () => {
  it('follows the system on the first visit', () => {
    systemPrefersDark(true);
    renderAt('/login');
    expect(root).toHaveClass('dark');
  });

  it('switches and remembers the choice', async () => {
    const user = renderAt('/login');
    expect(root).not.toHaveClass('dark');

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(root).toHaveClass('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument();
  });

  it('prefers the saved choice over the system', () => {
    systemPrefersDark(true);
    localStorage.setItem('theme', 'light');
    renderAt('/login');
    expect(root).not.toHaveClass('dark');
  });
});

describe('navigation', () => {
  const links = () =>
    within(screen.getByRole('navigation', { name: 'Main' }))
      .getAllByRole('link')
      .map((link) => link.textContent);

  it('has no navigation when logged out', () => {
    renderAt('/login');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('gives employees only their own page, with name and role', async () => {
    fake.state.session = session;
    renderAt('/');
    expect(await screen.findByText('Ana Smith')).toBeInTheDocument();
    expect(screen.getByText('employee')).toBeInTheDocument();
    expect(links()).toEqual(['My use cases']);
  });

  it('gives managers all three pages', async () => {
    fake.state.session = session;
    fake.state.role = 'manager';
    renderAt('/');
    await screen.findByText('Ana Smith');
    expect(links()).toEqual(['Dashboard', 'My use cases', 'Review']);
  });
});
