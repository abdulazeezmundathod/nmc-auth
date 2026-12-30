import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import type { ChangeEmailFormProps } from '../types.js';

function isValidEmail(value: string): boolean {
  const atIndex = value.indexOf('@');
  if (atIndex <= 0) return false;
  const domain = value.slice(atIndex + 1);
  return domain.includes('.') && !domain.includes('@');
}

export function ChangeEmailForm({
  currentEmail,
  pendingEmail,
  onSubmit,
  onCancel,
  isSubmitting = false,
  className = '',
}: ChangeEmailFormProps) {
  const emailId = useId();
  const messageId = useId();
  const mountedRef = useRef(true);

  const [newEmail, setNewEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const locked = isSubmitting || busy;

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (locked) return;
    setError(null);
    setStatusMessage(null);

    const normalized = newEmail.trim().toLowerCase();
    if (!normalized || !isValidEmail(normalized)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (currentEmail && normalized === currentEmail.trim().toLowerCase()) {
      setError('New email must be different from your current email.');
      return;
    }

    setBusy(true);
    try {
      const result = await onSubmit({ newEmail: normalized });
      if (!mountedRef.current) return;
      if (!result.ok) {
        setError(result.message ?? 'Could not request email change.');
        return;
      }
      setStatusMessage(
        result.message ??
          `Confirmation link sent to ${result.pendingEmail ?? normalized}.`
      );
      setNewEmail('');
    } catch {
      if (mountedRef.current) {
        setError('Unexpected error while updating email.');
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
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
      {(currentEmail || pendingEmail) && (
        <div className="space-y-1" data-nmc-auth="meta-list">
          {currentEmail && (
            <p className="text-xs text-slate-600" data-nmc-auth="hint">
              Current email: <strong>{currentEmail}</strong>
            </p>
          )}
          {pendingEmail && (
            <p className="text-xs text-slate-600" data-nmc-auth="hint">
              Pending verification: <strong>{pendingEmail}</strong>
            </p>
          )}
        </div>
      )}

      <div data-nmc-auth="field">
        <label
          htmlFor={emailId}
          className="block text-sm font-medium text-slate-700"
          data-nmc-auth="label"
        >
          New email address
        </label>
        <input
          id={emailId}
          name="newEmail"
          type="email"
          autoComplete="email"
          placeholder="new-email@example.com"
          required
          disabled={locked}
          aria-invalid={Boolean(error)}
          aria-describedby={error || statusMessage ? messageId : undefined}
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          data-nmc-auth="input"
        />
      </div>

      {error && (
        <p
          id={messageId}
          role="alert"
          className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"
          data-nmc-auth="error"
        >
          {error}
        </p>
      )}

      {!error && statusMessage && (
        <p
          id={messageId}
          role="status"
          className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700"
          data-nmc-auth="status"
        >
          {statusMessage}
        </p>
      )}

      <button
        type="submit"
        disabled={locked}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        data-nmc-auth="submit"
      >
        {locked ? 'Sending confirmation...' : 'Update email'}
      </button>

      {onCancel && (
        <p className="text-center text-xs text-slate-600" data-nmc-auth="footer">
          <button
            type="button"
            disabled={locked}
            onClick={onCancel}
            className="font-medium text-blue-600 hover:underline"
            data-nmc-auth="link-button"
          >
            Cancel
          </button>
        </p>
      )}
    </form>
  );
}
