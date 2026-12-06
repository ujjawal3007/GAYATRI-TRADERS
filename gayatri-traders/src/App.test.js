import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  window.history.replaceState({}, '', '/account');
  window.localStorage.clear();
  window.sessionStorage.clear();
  global.fetch = jest.fn();
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('registration sends an email OTP request and opens verification', async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'Verification code sent to your email.' }),
  });
  render(<App />);

  fireEvent.click(screen.getByRole('link', { name: /create an account/i }));
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Riya Sharma' } });
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'riya@example.com' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'correct-horse-42' } });
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));

  expect(await screen.findByLabelText(/6-digit verification code/i)).toBeInTheDocument();
  expect(window.location.pathname).toBe('/account/verify');
  expect(global.fetch).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({
    method: 'POST',
    body: JSON.stringify({
      name: 'Riya Sharma',
      contactType: 'email',
      contact: 'riya@example.com',
      password: 'correct-horse-42',
    }),
  }));
  expect(screen.getByText('Verification code sent to your email.')).toBeInTheDocument();
});

test('successful OTP verification stores the checkout token', async () => {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ token: 'verified-user-token', name: 'Riya Sharma' }),
  });
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: /create an account/i }));
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Riya Sharma' } });
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'riya@example.com' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'correct-horse-42' } });
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  await screen.findByLabelText(/6-digit verification code/i);
  fireEvent.change(screen.getByLabelText(/6-digit verification code/i), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: /verify email/i }));

  await waitFor(() => expect(window.localStorage.getItem('userToken')).toBe('verified-user-token'));
  expect(window.location.pathname).toBe('/account/welcome');
  expect(screen.getByText(/welcome to/i)).toBeInTheDocument();
  expect(global.fetch).toHaveBeenLastCalledWith('/api/auth/verify-email', expect.objectContaining({
    body: JSON.stringify({ contactType: 'email', contact: 'riya@example.com', otp: '123456' }),
  }));
});

test('resending a verification code calls the resend endpoint', async () => {
  global.fetch
    .mockResolvedValueOnce({ ok: true, json: async () => ({}) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ message: 'Verification code sent.' }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ message: 'A new verification code has been sent.' }) });
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: /create an account/i }));
  fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Riya Sharma' } });
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'riya@example.com' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'correct-horse-42' } });
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  await screen.findByLabelText(/6-digit verification code/i);
  fireEvent.click(screen.getByRole('button', { name: /send a new code/i }));

  expect(await screen.findByText('A new verification code has been sent.')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenLastCalledWith('/api/auth/resend-verification', expect.objectContaining({
    body: JSON.stringify({ contactType: 'email', contact: 'riya@example.com' }),
  }));
});

test('login uses the email auth endpoint and reports server errors', async () => {
  global.fetch.mockResolvedValue({
    ok: false,
    json: async () => ({ message: 'Invalid credentials.' }),
  });
  render(<App />);
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'riya@example.com' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'wrong-password' } });
  fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials.');
  expect(global.fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
    body: JSON.stringify({
      contactType: 'email',
      identifier: 'riya@example.com',
      password: 'wrong-password',
    }),
  }));
});
