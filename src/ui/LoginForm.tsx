import { useId, useState, type SyntheticEvent } from 'react';
import type { LoginFormProps } from '../types.js';
import { PasswordInput } from './PasswordInput.js';

export function LoginForm({
  onSubmit,
  onSwitchToRegister,
  onSwitchToForgotPassword,
  isSubmitting = false,
  className = '',
}: LoginFormProps) {
  const emailId = useId();
  const passwordId = useId();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loading = isSubmitting || busy;

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Email and password are required.');
      return;
    }

    setBusy(true);
    try {
      const result = await onSubmit({ email: trimmedEmail, password });
      if (!result.ok) {
        setError(result.message ?? 'Sign in failed.');
      }
    } catch {
      setError('Unexpected error while signing in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`space-y-4 ${className}`}
      data-nmc-auth="form"
      noValidate
    >
      <div data-nmc-auth="field">
        <label
          htmlFor={emailId}
          className="block text-sm font-medium text-slate-700"
          data-nmc-auth="label"
        >
          Email
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          data-nmc-auth="input"
        />
      </div>

      <div data-nmc-auth="field">
        <div className="flex items-center justify-between" data-nmc-auth="label-row">
          <label
            htmlFor={passwordId}
            className="block text-sm font-medium text-slate-700"
            data-nmc-auth="label"
          >
            Password
          </label>
          {onSwitchToForgotPassword && (
            <button
              type="button"
              onClick={onSwitchToForgotPassword}
              className="text-xs font-medium text-blue-600 hover:underline"
              data-nmc-auth="link-button"
            >
              Forgot password?
            </button>
          )}
        </div>
        <PasswordInput
          id={passwordId}
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"
          data-nmc-auth="error"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        data-nmc-auth="submit"
      >
        {loading ? 'Signing in...' : 'Sign in'}
      </button>

      {onSwitchToRegister && (
        <p className="text-center text-xs text-slate-600" data-nmc-auth="footer">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-medium text-blue-600 hover:underline"
            data-nmc-auth="link-button"
          >
            Create one
          </button>
        </p>
      )}
    </form>
  );
}
