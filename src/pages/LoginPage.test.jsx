import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../hooks/AuthContext.jsx';
import LoginPage, { INVALID_CREDENTIALS_MESSAGE } from './LoginPage.jsx';

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/visitors" element={<p>Visitors page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

function jsonResponse(status, body) {
  return { ok: status < 300, status, headers: { get: () => null }, json: async () => body };
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the friendly message for invalid credentials', async () => {
    fetch.mockResolvedValue(
      jsonResponse(401, { status: 401, code: 'invalid_credentials', message: 'x', correlationId: 'c1', errors: null })
    );
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Username'), 'admin');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Login' }));

    expect(await screen.findByText(INVALID_CREDENTIALS_MESSAGE)).toBeInTheDocument();
    expect(INVALID_CREDENTIALS_MESSAGE).toBe('Invalid username or password. Please verify your credentials and try again.');
    expect(screen.getByRole('button', { name: 'Login' })).toBeEnabled();
  });

  it('disables the Login button while submitting', async () => {
    let resolveFetch;
    fetch.mockReturnValue(new Promise((resolve) => { resolveFetch = resolve; }));
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('Username'), 'admin');
    await user.type(screen.getByLabelText('Password'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Login' }));

    expect(screen.getByRole('button', { name: 'Login' })).toBeDisabled();

    resolveFetch(
      jsonResponse(200, { token: 't', expiresAtUtc: '2999-01-01T00:00:00Z', username: 'admin', role: 'Admin' })
    );
    expect(await screen.findByText('Visitors page')).toBeInTheDocument();
  });
});
