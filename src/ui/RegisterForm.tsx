import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type SyntheticEvent,
} from 'react';
import type { RegisterFormProps, UsernameAvailabilityResult } from '../types.js';
import {
  deriveUsernameFromEmail,
  normalizeUsername,
  validateUsernameFormat,
} from '../utils/username.js';
import { PasswordInput } from './PasswordInput.js';
import { validatePasswordInput } from './passwordValidation.js';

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

function deriveUsernameCandidate(emailOrUsername: string): string {
  const withoutDomain = emailOrUsername.includes('@')
    ? (emailOrUsername.split('@')[0] ?? '')
    : emailOrUsername;
  return deriveUsernameFromEmail(`${withoutDomain}@local.invalid`);
}

export function RegisterForm({
  onSubmit,
  onCheckUsername,
  onSwitchToLogin,
  isSubmitting = false,
  minPasswordLength = 6,
  requireUsername = false,
  showUsernameField = true,
  showConfirmPassword = true,
  requireConfirmPassword,
  autoDeriveUsernameFromEmail = true,
  usernameCheckDebounceMs = 400,
  className = '',
}: RegisterFormProps) {
  const nameId = useId();
  const emailId = useId();
  const usernameId = useId();
  const passwordId = useId();
  const confirmPasswordId = useId();
  const usernameStatusId = useId();

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const usernameInputRef = useRef<HTMLInputElement | null>(null);
  const hasEditedUsernameRef = useRef(false);
  const checkRequestIdRef = useRef(0);
  const mountedRef = useRef(true);

  const shouldShowConfirm = showConfirmPassword;
  const shouldRequireConfirm = requireConfirmPassword ?? shouldShowConfirm;

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [usernameCheck, setUsernameCheck] = useState<UsernameCheckState>({
    status: 'idle',
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loading = isSubmitting || busy;

  const syncDerivedUsernameFromEmail = useCallback(
    (nextEmail: string) => {
      if (
        !showUsernameField ||
        !autoDeriveUsernameFromEmail ||
        hasEditedUsernameRef.current
      ) {
        return;
      }

      const derived = deriveUsernameCandidate(nextEmail);
      setUsername((prev) => (prev === derived ? prev : derived));
    },
    [autoDeriveUsernameFromEmail, showUsernameField]
  );

  const reconcileDomAutofill = useCallback(() => {
    const domEmail = emailInputRef.current?.value;
    if (typeof domEmail === 'string' && domEmail !== email) {
      setEmail(domEmail);
      syncDerivedUsernameFromEmail(domEmail);
    }

    if (!showUsernameField) {
      return;
    }

    const domUsername = usernameInputRef.current?.value;
    if (typeof domUsername === 'string' && domUsername !== username) {
      if (domUsername.includes('@') && !hasEditedUsernameRef.current) {
        setUsername(deriveUsernameCandidate(domUsername));
      } else {
        setUsername(domUsername);
      }
    }
  }, [email, showUsernameField, syncDerivedUsernameFromEmail, username]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(reconcileDomAutofill);
    const timerId = window.setTimeout(reconcileDomAutofill, 150);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [reconcileDomAutofill]);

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

    const candidate = trimmed.includes('@')
      ? deriveUsernameCandidate(trimmed)
      : trimmed;
    const validation = validateUsernameFormat(candidate);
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

        if (!mountedRef.current || checkRequestIdRef.current !== requestId) {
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
        if (!mountedRef.current || checkRequestIdRef.current !== requestId) {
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
    syncDerivedUsernameFromEmail(nextEmail);
  };

  const handleUsernameChange = (nextUsername: string) => {
    const cleaned = nextUsername.includes('@')
      ? deriveUsernameCandidate(nextUsername)
      : nextUsername;
    hasEditedUsernameRef.current = cleaned.trim().length > 0;
    setUsername(cleaned);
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

    const effectiveEmail = (emailInputRef.current?.value ?? email).trim();
    const effectiveUsernameRaw = showUsernameField
      ? (usernameInputRef.current?.value ?? username).trim()
      : '';
    const trimmedName = displayName.trim();

    if (!trimmedName || !effectiveEmail) {
      setError('Display name and email are required.');
      return;
    }

    const passwordValidation = validatePasswordInput({
      password,
      confirmPassword,
      minPasswordLength,
      requireConfirmPassword: shouldRequireConfirm,
    });
    if (!passwordValidation.ok) {
      setError(passwordValidation.message ?? 'Invalid password.');
      return;
    }

    let normalizedUsername: string | undefined;

    if (showUsernameField && effectiveUsernameRaw) {
      const candidate = effectiveUsernameRaw.includes('@')
        ? deriveUsernameCandidate(effectiveUsernameRaw)
        : effectiveUsernameRaw;
      const validation = validateUsernameFormat(candidate);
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
        email: effectiveEmail,
        password,
      });

      if (!mountedRef.current) return;

      if (!result.ok) {
        setError(result.message ?? 'Registration failed.');
      } else if (result.message) {
        setStatusMessage(result.message);
      }
    } catch {
      if (mountedRef.current) {
        setError('Unexpected error while registering.');
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className={className} data-nmc-auth="form" noValidate>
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
          ref={emailInputRef}
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => handleEmailChange(e.target.value)}
          onInput={(e) => handleEmailChange(e.currentTarget.value)}
          onBlur={reconcileDomAutofill}
          data-nmc-auth="input"
        />
      </div>

      {showUsernameField && (
        <div data-nmc-auth="field">
          <label htmlFor={usernameId} data-nmc-auth="label">
            Username{requireUsername ? '' : ' (optional)'}
          </label>
          <input
            ref={usernameInputRef}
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
            onInput={(e) => handleUsernameChange(e.currentTarget.value)}
            onBlur={reconcileDomAutofill}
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
        <PasswordInput
          id={passwordId}
          name="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      {shouldShowConfirm && (
        <div data-nmc-auth="field">
          <label htmlFor={confirmPasswordId} data-nmc-auth="label">
            Confirm password
          </label>
          <PasswordInput
            id={confirmPasswordId}
            name="confirmPassword"
            autoComplete="new-password"
            required={shouldRequireConfirm}
            showLabel="Show confirm password"
            hideLabel="Hide confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
      )}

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
          <button type="button" onClick={onSwitchToLogin} data-nmc-auth="link-button">
            Sign in
          </button>
        </p>
      )}
    </form>
  );
}
