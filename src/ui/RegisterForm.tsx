import { useId, useState, type SyntheticEvent } from 'react';
import type { RegisterFormProps } from '../types.js';

export function RegisterForm({
  onSubmit,
  onSwitchToLogin,
  isSubmitting = false,
  minPasswordLength = 6,
  requireUsername = false,
  showUsernameField = true,
  className = '',
}: RegisterFormProps) {
  const nameId = useId();
  const emailId = useId();
  const usernameId = useId();
  const passwordId = useId();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loading = isSubmitting || busy;

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();
    const normalizedUsername = username.trim().toLowerCase() || undefined;

    if (!trimmedName || !trimmedEmail || password.length < minPasswordLength) {
      setError(
        `Enter your name, valid email, and a password (min ${minPasswordLength} characters).`
      );
      return;
    }

    if (requireUsername && !normalizedUsername) {
      setError('Username is required.');
      return;
    }

    setBusy(true);
    try {
      const result = await onSubmit({
        displayName: trimmedName,
        username: normalizedUsername,
        email: trimmedEmail,
        password,
      });

      if (!result.ok) {
        setError(result.message ?? 'Registration failed.');
      } else if (result.message) {
        setStatusMessage(result.message);
      }
    } catch {
      setError('Unexpected error while registering.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 ${className}`} noValidate>
      <div>
        <label htmlFor={nameId} className="block text-sm font-medium text-slate-700">
          Display name
        </label>
        <input
          id={nameId}
          name="displayName"
          type="text"
          autoComplete="name"
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
      </div>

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

      {showUsernameField && (
        <div>
          <label
            htmlFor={usernameId}
            className="block text-sm font-medium text-slate-700"
          >
            Username{requireUsername ? '' : ' (optional)'}
          </label>
          <input
            id={usernameId}
            name="username"
            type="text"
            autoComplete="username"
            required={requireUsername}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>
      )}

      <div>
        <label htmlFor={passwordId} className="block text-sm font-medium text-slate-700">
          Password
        </label>
        <input
          id={passwordId}
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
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
        {loading ? 'Creating account...' : 'Create account'}
      </button>

      {onSwitchToLogin && (
        <p className="text-center text-xs text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-medium text-blue-600 hover:underline"
          >
            Sign in
          </button>
        </p>
      )}
    </form>
  );
}