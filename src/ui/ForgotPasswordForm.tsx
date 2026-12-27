import { useEffect, useId, useState, type SyntheticEvent } from 'react';
import type { AuthReturnState, ForgotPasswordFormProps } from '../types.js';
import { useAuth } from './AuthProvider.js';

export function ForgotPasswordForm({
  onSubmit,
  onReturn,
  returnLabel = 'Back',
  defaultEmail = '',
  isSubmitting = false,
  className = '',
}: ForgotPasswordFormProps) {
  const emailId = useId();
  const { session } = useAuth();
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loading = isSubmitting || busy;

  // Prefill only when the user has not typed a custom email yet.
  useEffect(() => {
    if (!defaultEmail) return;
    setEmail((prev) => (prev.trim().length > 0 ? prev : defaultEmail));
  }, [defaultEmail]);

  const handleReturn = () => {
    if (!onReturn) return;
    const isAuthenticated = Boolean(session);
    const state: AuthReturnState = {
      context: isAuthenticated ? 'authenticated' : 'unauthenticated',
      isAuthenticated,
      session,
    };
    onReturn(state);
  };

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Email is required.');
      return;
    }

    setBusy(true);
    try {
      const result = await onSubmit({ email: trimmedEmail });
      if (!result.ok) {
        setError(result.message ?? 'Could not send reset link.');
      } else {
        setStatusMessage(
          result.message ?? 'Reset instructions sent if the account exists.'
        );
      }
    } catch {
      setError('Unexpected error while sending reset link.');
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

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"
          data-nmc-auth="error"
        >
          {error}
        </p>
      )}

      {statusMessage && (
        <p
          className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
          data-nmc-auth="status"
        >
          {statusMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        data-nmc-auth="submit"
      >
        {loading ? 'Sending...' : 'Send reset link'}
      </button>

      {onReturn && (
        <p className="text-center text-xs text-slate-600" data-nmc-auth="footer">
          <button
            type="button"
            onClick={handleReturn}
            className="font-medium text-blue-600 hover:underline"
            data-nmc-auth="link-button"
          >
            {returnLabel}
          </button>
        </p>
      )}
    </form>
  );
}
