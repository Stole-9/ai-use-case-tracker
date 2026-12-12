import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.jsx';
import { GITHUB_URL } from '../src/components/Footer.jsx';

const fake = vi.hoisted(() => {
  const state = { session: null, listener: null };
  const departments = [{ id: 'dep-1', name: 'Sales' }];
  const profile = { id: 'user-1', full_name: 'Test User', role: 'employee' };
  const emit = (session) => {
    state.session = session;
    state.listener?.('CHANGE', session);
  };
  const supabase = {
    auth: {
      onAuthStateChange: (callback) => {
        state.listener = callback;
        callback('INITIAL_SESSION', state.session);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      signOut: vi.fn(),
    },
    from: (table) => ({
      select: () => ({
        order: () => Promise.resolve({ data: departments, error: null }),
        eq: () => ({
          single: () => Promise.resolve({ data: profile, error: null }),
          order: () => Promise.resolve({ data: [], error: null }),
        }),
      }),
      table,
    }),
  };
  return { state, emit, supabase };
});

vi.mock('../src/lib/supabase.js', () => ({ supabase: fake.supabase }));

const session = { user: { id: 'user-1', email: 'test@example.com' } };
const { signInWithPassword, signUp, signOut } = fake.supabase.auth;

function Path() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Path />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const currentPath = () => screen.getByTestId('path').textContent;

beforeEach(() => {
  fake.state.session = null;
  fake.state.listener = null;
  signInWithPassword.mockReset().mockImplementation(async () => {
    act(() => fake.emit(session));
    return { error: null };
  });
  signUp.mockReset().mockResolvedValue({ data: { session }, error: null });
  signOut.mockReset().mockImplementation(async () => {
    act(() => fake.emit(null));
    return { error: null };
  });
});

describe('route protection', () => {
  it('redirects to login when there is no session', () => {
    renderAt('/');
    expect(currentPath()).toBe('/login');
  });

  it('shows the protected page when there is a session', async () => {
    fake.state.session = session;
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'My use cases' })).toBeInTheDocument();
    expect(await screen.findByText('Test User')).toBeInTheDocument();
  });

  it('sends a logged-in user away from the login page', () => {
    fake.state.session = session;
    renderAt('/login');
    expect(currentPath()).toBe('/');
  });
});

describe('login', () => {
  it('validates the fields before calling Supabase', async () => {
    const user = renderAt('/login');
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it('logs in with the entered values and opens the home page', async () => {
    const user = renderAt('/');
    await user.type(screen.getByLabelText('Email'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'secret123',
    });
    expect(currentPath()).toBe('/');
  });

  it('shows a generic message for wrong credentials', async () => {
    signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', message: 'x' } });
    const user = renderAt('/login');
    await user.type(screen.getByLabelText('Email'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
  });
});

describe('sign up', () => {
  it('requires every field', async () => {
    const user = renderAt('/signup');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Use at least 6 characters.')).toBeInTheDocument();
    expect(screen.getByText('Choose your department.')).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it('sends the full name and department as metadata', async () => {
    const user = renderAt('/signup');
    await user.type(screen.getByLabelText('Full name'), 'Test User');
    await user.type(screen.getByLabelText('Email'), 'test@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await screen.findByRole('option', { name: 'Sales' });
    await user.selectOptions(screen.getByLabelText('Department'), 'dep-1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(signUp).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'secret123',
      options: { data: { full_name: 'Test User', department_id: 'dep-1' } },
    });
  });
});

describe('log out and layout', () => {
  it('signs out this browser only and ends on the login page', async () => {
    fake.state.session = session;
    const user = renderAt('/');
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(currentPath()).toBe('/login');
  });

  it('renders the GitHub footer link', () => {
    renderAt('/login');
    expect(screen.getByRole('link', { name: 'View the project on GitHub' })).toHaveAttribute(
      'href',
      GITHUB_URL,
    );
  });
});
