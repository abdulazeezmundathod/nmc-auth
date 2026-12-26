import { useId, useState, type SyntheticEvent } from 'react';
import type { ForgotPasswordFormProps } from '../types.js';

export function ForgotPasswordForm({
  onSubmit,
  onBackToLogin,
  isSubmitting = false,
  className = '',
}: ForgotPasswordFormProps) {
  const emailId = useId();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loading = isSubmitting || busy;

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
    <form onSubmit={handleSubmit} className={`space-y-4 ${className}`} noValidate>
      <div>
        <label htmlFor={emailId} className="block text-sm font-medium text-slate-700">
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
        />
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {statusMessage && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {statusMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {loading ? 'Sending...' : 'Send reset link'}
      </button>

      {onBackToLogin && (
        <p className="text-center text-xs text-slate-600">
          <button
            type="button"
            onClick={onBackToLogin}
            className="font-medium text-blue-600 hover:underline"
          >
            Back to sign in
          </button>
        </p>
      )}
    </form>
  );
}
