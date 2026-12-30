import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import type { LoginFormProps } from '../types.js';
import { PasswordInput } from './PasswordInput.js';

function formatRequiredError(identifierLabel: string): string {
  const normalizedLabel = identifierLabel.trim();
  if (!normalizedLabel || normalizedLabel.length > 40) {
    return 'Account identifier and password are required.';
  }
  return `${normalizedLabel} and password are required.`;
}

export function LoginForm({
  onSubmit,
  identifierLabel = 'Email or username',
  identifierPlaceholder = 'name@example.com or username',
  onSwitchToRegister,
  onSwitchToForgotPassword,
  onContinueAsGuest,
  guestLabel = 'Continue as guest',
  isSubmitting = false,
  isGuestSubmitting = false,
  className = '',
}: LoginFormProps) {
  const identifierId = useId();
  const passwordId = useId();
  const errorId = useId();
  const mountedRef = useRef(true);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const submitting = isSubmitting || busy;
  const guestSubmitting = isGuestSubmitting || guestBusy;
  const locked = submitting || guestSubmitting;

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (locked) return;
    setError(null);

    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      setError(formatRequiredError(identifierLabel));
      return;
    }

    setBusy(true);
    try {
      const result = await onSubmit({ identifier: trimmedIdentifier, password });
      if (mountedRef.current && !result.ok) {
        setError(result.message ?? 'Sign in failed.');
      }
    } catch {
      if (mountedRef.current) {
        setError('Unexpected error while signing in.');
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  const handleGuestClick = async () => {
    if (!onContinueAsGuest || locked) return;
    setError(null);
    setGuestBusy(true);
    try {
      const result = await onContinueAsGuest();
      if (mountedRef.current && result && !result.ok) {
        setError(result.message ?? 'Could not start guest session.');
      }
    } catch {
      if (mountedRef.current) {
        setError('Unexpected error while starting guest session.');
      }
    } finally {
      if (mountedRef.current) {
        setGuestBusy(false);
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`space-y-4 ${className}`}
      data-nmc-auth="form"
      aria-busy={locked}
      noValidate
    >
      <div data-nmc-auth="field">
        <label
          htmlFor={identifierId}
          className="block text-sm font-medium text-slate-700"
          data-nmc-auth="label"
        >
          {identifierLabel}
        </label>
        <input
          id={identifierId}
          name="identifier"
          type="text"
          autoComplete="username"
          placeholder={identifierPlaceholder}
          required
          disabled={locked}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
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
              disabled={locked}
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
          disabled={locked}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"
          data-nmc-auth="error"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={locked}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        data-nmc-auth="submit"
      >
        {submitting ? 'Signing in...' : 'Sign in'}
      </button>

      {onContinueAsGuest && (
        <button
          type="button"
          disabled={locked}
          onClick={handleGuestClick}
          className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          data-nmc-auth="secondary-button"
        >
          {guestSubmitting ? 'Starting guest session...' : guestLabel}
        </button>
      )}

      {onSwitchToRegister && (
        <p className="text-center text-xs text-slate-600" data-nmc-auth="footer">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            disabled={locked}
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
