import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../src/context/AuthContext';
import { AuthPage } from '../src/pages/AuthPage';

describe('AuthPage', () => {
  it('switches between sign in and create account and submits credentials', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue(undefined);
    const register = vi.fn().mockResolvedValue(undefined);

    const authValue: AuthContextValue = {
      user: null,
      token: null,
      isLoading: false,
      login,
      register,
      logout: vi.fn(),
    };

    render(
      <AuthContext.Provider value={authValue}>
        <AuthPage />
      </AuthContext.Provider>
    );

    await user.click(screen.getByRole('button', { name: /use attendee account/i }));
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith('demo@eventcraft.local', 'Demo@12345');
    });

    await user.click(screen.getByRole('tab', { name: /create account/i }));
    await user.type(screen.getByLabelText(/full name/i), 'Yash Test');
    await user.clear(screen.getByLabelText(/email address/i));
    await user.type(screen.getByLabelText(/email address/i), 'yash@example.com');
    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'Secret123!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(register).toHaveBeenCalledWith('Yash Test', 'yash@example.com', 'Secret123!');
    });
  });
});
