import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import type { ClaimAccountFormProps } from '../types.js';
import { normalizeUsername, stripLeadingAt } from '../utils/username.js';
import { PasswordInput } from './PasswordInput.js';

function isValidEmail(value: string): boolean {
  const atIndex = value.indexOf('@');
  if (atIndex <= 0) return false;
  const domain = value.slice(atIndex + 1);
  return domain.includes('.') && !domain.includes('@');
}

export function ClaimAccountForm({
  onSubmit,
  onSwitchToLogin,
  requireUsername = false,
  showDisplayNameField = true,
  minPasswordLength = 8,
  isSubmitting = false,
  className = '',
}: ClaimAccountFormProps) {
  const displayNameId = useId();
  const usernameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const messageId = useId();
  const mountedRef = useRef(true);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [showSignInHint, setShowSignInHint] = useState(false);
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
    setShowSignInHint(false);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < minPasswordLength) {
      setError(`Password must be at least ${minPasswordLength} characters.`);
      return;
    }

    const normalizedUsername = normalizeUsername(stripLeadingAt(username));
    if (requireUsername && !normalizedUsername) {
      setError('Username is required to claim this account.');
      return;
    }

    setBusy(true);
    try {
      const result = await onSubmit({
        email: normalizedEmail,
        password,
        displayName: displayName.trim() || undefined,
        username: normalizedUsername || undefined,
        strategy: 'link',
      });
      if (!mountedRef.current) return;
      if (!result.ok) {
        setError(result.message ?? 'Could not claim account.');
        setShowSignInHint(result.errorCode === 'CLAIM_CONFLICT');
        return;
      }
      setStatusMessage(
        result.message ??
          `Verification link sent to ${result.pendingEmail ?? normalizedEmail}.`
      );
      setPassword('');
    } catch {
      if (mountedRef.current) {
        setError('Unexpected error while claiming account.');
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
      {showDisplayNameField && (
        <div data-nmc-auth="field">
          <label
            htmlFor={displayNameId}
            className="block text-sm font-medium text-slate-700"
            data-nmc-auth="label"
          >
            Display name
          </label>
          <input
            id={displayNameId}
            name="displayName"
            type="text"
            autoComplete="name"
            placeholder="Your name"
            disabled={locked}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            data-nmc-auth="input"
          />
        </div>
      )}

      <div data-nmc-auth="field">
        <label
          htmlFor={usernameId}
          className="block text-sm font-medium text-slate-700"
          data-nmc-auth="label"
        >
          Username{requireUsername ? '' : ' (optional)'}
        </label>
        <input
          id={usernameId}
          name="username"
          type="text"
          autoComplete="username"
          placeholder="your_handle"
          required={requireUsername}
          disabled={locked}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          data-nmc-auth="input"
        />
      </div>

      <div data-nmc-auth="field">
        <label
          htmlFor={emailId}
          className="block text-sm font-medium text-slate-700"
          data-nmc-auth="label"
        >
          Email address
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          required
          disabled={locked}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          data-nmc-auth="input"
        />
      </div>

      <div data-nmc-auth="field">
        <label
          htmlFor={passwordId}
          className="block text-sm font-medium text-slate-700"
          data-nmc-auth="label"
        >
          Password
        </label>
        <PasswordInput
          id={passwordId}
          name="password"
          autoComplete="new-password"
          required
          disabled={locked}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>

      {error && (
        <div className="space-y-1">
          <p
            id={messageId}
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700"
            data-nmc-auth="error"
          >
            {error}
          </p>
          {showSignInHint && onSwitchToLogin && (
            <p className="text-xs text-slate-600" data-nmc-auth="hint">
              Already have an account?{' '}
              <button
                type="button"
                disabled={locked}
                onClick={onSwitchToLogin}
                className="font-medium text-blue-600 hover:underline"
                data-nmc-auth="link-button"
              >
                Sign in instead
              </button>
            </p>
          )}
        </div>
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
        {locked ? 'Claiming account...' : 'Claim account'}
      </button>

      {onSwitchToLogin && (
        <p className="text-center text-xs text-slate-600" data-nmc-auth="footer">
          Already have an account?{' '}
          <button
            type="button"
            disabled={locked}
            onClick={onSwitchToLogin}
            className="font-medium text-blue-600 hover:underline"
            data-nmc-auth="link-button"
          >
            Sign in
          </button>
        </p>
      )}
    </form>
  );
}
