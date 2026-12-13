import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DEMO_MANAGER } from '../src/lib/constants.js';
import Login from '../src/pages/Login.jsx';

vi.mock('../src/lib/supabase.js', () => ({ supabase: {} }));

describe('demo manager account', () => {
  it('shows its email and password on the login page', () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );
    expect(screen.getByText(DEMO_MANAGER.email)).toBeTruthy();
    expect(screen.getByText(DEMO_MANAGER.password)).toBeTruthy();
  });
});
