import {
  useEffect,
  useId,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import type {
  RegisterFormProps,
  UsernameAvailabilityResult,
} from '../types.js';
import {
  deriveUsernameFromEmail,
  normalizeUsername,
  validateUsernameFormat,
} from '../utils/username.js';

type UsernameCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'available'; normalized: string }
  | {
      status: 'invalid' | 'taken' | 'reserved' | 'unavailable';
      normalized: string;
      message: string;
      suggestions: string[];
    };

export function RegisterForm({
  onSubmit,
  onCheckUsername,
  onSwitchToLogin,
  isSubmitting = false,
  minPasswordLength = 6,
  requireUsername = false,
  showUsernameField = true,
  autoDeriveUsernameFromEmail = true,
  usernameCheckDebounceMs = 400,
  className = '',
}: RegisterFormProps) {
  const nameId = useId();
  const emailId = useId();
  const usernameId = useId();
  const passwordId = useId();
  const usernameStatusId = useId();

  const hasEditedUsernameRef = useRef(false);
  const checkRequestIdRef = useRef(0);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<UsernameCheckState>({
    status: 'idle',
  });

  const loading = isSubmitting || busy;

  useEffect(() => {
    if (!showUsernameField) {
      setUsernameCheck({ status: 'idle' });
      return;
    }

    const trimmed = username.trim();
    if (!trimmed) {
      checkRequestIdRef.current += 1;
      setUsernameCheck({ status: 'idle' });
      return;
    }

    const validation = validateUsernameFormat(trimmed);
    if (!validation.ok) {
      checkRequestIdRef.current += 1;
      setUsernameCheck({
        status: validation.reason ?? 'invalid',
        normalized: validation.normalized,
        message: validation.message ?? 'Invalid username.',
        suggestions: [],
      });
      return;
    }

    if (!onCheckUsername) {
      setUsernameCheck({ status: 'idle' });
      return;
    }

    const requestId = checkRequestIdRef.current + 1;
    checkRequestIdRef.current = requestId;
    setUsernameCheck({ status: 'checking' });

    const timerId = window.setTimeout(async () => {
      try {
        const result: UsernameAvailabilityResult = await onCheckUsername(
          validation.normalized
        );

        // Ignore stale async responses from earlier keystrokes.
        if (checkRequestIdRef.current !== requestId) {
          return;
        }

        if (result.available) {
          setUsernameCheck({
            status: 'available',
            normalized: result.normalized || validation.normalized,
          });
          return;
        }

        const reason = result.reason ?? 'taken';
        const defaultMessage =
          reason === 'taken'
            ? 'This username is taken.'
            : reason === 'reserved'
              ? 'This username is reserved.'
              : reason === 'invalid'
                ? 'Invalid username format.'
                : 'Unable to verify username availability right now.';

        setUsernameCheck({
          status: reason,
          normalized: result.normalized || validation.normalized,
          message: result.message ?? defaultMessage,
          suggestions: (result.suggestions ?? []).slice(0, 5),
        });
      } catch {
        if (checkRequestIdRef.current !== requestId) {
          return;
        }
        setUsernameCheck({
          status: 'unavailable',
          normalized: validation.normalized,
          message: 'Unable to verify username availability right now.',
          suggestions: [],
        });
      }
    }, usernameCheckDebounceMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [username, showUsernameField, onCheckUsername, usernameCheckDebounceMs]);

  const handleEmailChange = (nextEmail: string) => {
    setEmail(nextEmail);

    if (
      showUsernameField &&
      autoDeriveUsernameFromEmail &&
      !hasEditedUsernameRef.current
    ) {
      setUsername(deriveUsernameFromEmail(nextEmail));
    }
  };

  const handleUsernameChange = (nextUsername: string) => {
    hasEditedUsernameRef.current = nextUsername.trim().length > 0;
    setUsername(nextUsername);
  };

  const handleSelectSuggestion = (suggestion: string) => {
    hasEditedUsernameRef.current = true;
    setUsername(normalizeUsername(suggestion));
    setError(null);
  };

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();
    const trimmedUsername = username.trim();

    if (!trimmedName || !trimmedEmail || password.length < minPasswordLength) {
      setError(
        `Enter your name, valid email, and a password (min ${minPasswordLength} characters).`
      );
      return;
    }

    let normalizedUsername: string | undefined;

    if (showUsernameField && trimmedUsername) {
      const validation = validateUsernameFormat(trimmedUsername);
      if (!validation.ok) {
        setError(validation.message ?? 'Please enter a valid username.');
        return;
      }

      if (usernameCheck.status === 'checking') {
        setError('Please wait while username availability is being checked.');
        return;
      }

      if (
        usernameCheck.status === 'taken' ||
        usernameCheck.status === 'reserved' ||
        usernameCheck.status === 'invalid'
      ) {
        setError(usernameCheck.message);
        return;
      }

      normalizedUsername = validation.normalized;
    } else if (showUsernameField && requireUsername) {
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
    <form
      onSubmit={handleSubmit}
      className={className}
      data-nmc-auth="form"
      noValidate
    >
      <div data-nmc-auth="field">
        <label htmlFor={nameId} data-nmc-auth="label">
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
          data-nmc-auth="input"
        />
      </div>

      <div data-nmc-auth="field">
        <label htmlFor={emailId} data-nmc-auth="label">
          Email
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => handleEmailChange(e.target.value)}
          data-nmc-auth="input"
        />
      </div>

      {showUsernameField && (
        <div data-nmc-auth="field">
          <label htmlFor={usernameId} data-nmc-auth="label">
            Username{requireUsername ? '' : ' (optional)'}
          </label>
          <input
            id={usernameId}
            name="username"
            type="text"
            autoComplete="username"
            required={requireUsername}
            aria-describedby={
              usernameCheck.status !== 'idle' ? usernameStatusId : undefined
            }
            value={username}
            onChange={(e) => handleUsernameChange(e.target.value)}
            data-nmc-auth="input"
          />

          {usernameCheck.status === 'checking' && (
            <p id={usernameStatusId} data-nmc-auth="hint">
              Checking username availability...
            </p>
          )}

          {usernameCheck.status === 'available' && (
            <p id={usernameStatusId} data-nmc-auth="username-available">
              @{usernameCheck.normalized} is available.
            </p>
          )}

          {(usernameCheck.status === 'invalid' ||
            usernameCheck.status === 'taken' ||
            usernameCheck.status === 'reserved' ||
            usernameCheck.status === 'unavailable') && (
            <div id={usernameStatusId} data-nmc-auth="username-feedback">
              <p role="alert" data-nmc-auth="error">
                {usernameCheck.message}
              </p>

              {usernameCheck.suggestions.length > 0 && (
                <div data-nmc-auth="username-suggestions">
                  <span data-nmc-auth="hint">Try:</span>
                  {usernameCheck.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleSelectSuggestion(suggestion)}
                      data-nmc-auth="suggestion-chip"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div data-nmc-auth="field">
        <label htmlFor={passwordId} data-nmc-auth="label">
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
          data-nmc-auth="input"
        />
      </div>

      {error && (
        <p role="alert" data-nmc-auth="error">
          {error}
        </p>
      )}

      {statusMessage && <p data-nmc-auth="status">{statusMessage}</p>}

      <button type="submit" disabled={loading} data-nmc-auth="submit">
        {loading ? 'Creating account...' : 'Create account'}
      </button>

      {onSwitchToLogin && (
        <p data-nmc-auth="footer">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onSwitchToLogin}
            data-nmc-auth="link-button"
          >
            Sign in
          </button>
        </p>
      )}
    </form>
  );
}