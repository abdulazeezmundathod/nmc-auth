import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import type { AuthReturnState, UpdatePasswordFormProps } from '../types.js';
import { useAuth } from './AuthProvider.js';
import { PasswordInput } from './PasswordInput.js';
import { validatePasswordInput } from './passwordValidation.js';

export function UpdatePasswordForm({
  mode = 'change',
  requireCurrentPassword,
  onSubmit,
  onForgotPassword,
  onReturn,
  returnLabel = 'Back',
  isSubmitting = false,
  minPasswordLength = 6,
  className = '',
}: UpdatePasswordFormProps) {
  const currentPasswordId = useId();
  const newPasswordId = useId();
  const confirmPasswordId = useId();
  const mountedRef = useRef(true);
  const { session } = useAuth();

  const isChangeMode = mode === 'change';
  const shouldRequireCurrent = requireCurrentPassword ?? isChangeMode;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loading = isSubmitting || busy;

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

    if (shouldRequireCurrent && !currentPassword) {
      setError('Current password is required.');
      return;
    }

    const validation = validatePasswordInput({
      password: newPassword,
      confirmPassword,
      minPasswordLength,
      requireConfirmPassword: true,
      currentPassword: shouldRequireCurrent ? currentPassword : undefined,
      disallowSameAsCurrent: shouldRequireCurrent,
    });
    if (!validation.ok) {
      setError(validation.message ?? 'Invalid password.');
      return;
    }

    setBusy(true);
    try {
      const result = await onSubmit({
        ...(shouldRequireCurrent ? { currentPassword } : {}),
        newPassword,
      });

      if (!mountedRef.current) return;

      if (!result.ok) {
        setError(result.message ?? 'Could not update password.');
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusMessage(result.message ?? 'Password updated successfully.');
    } catch {
      if (mountedRef.current) {
        setError('Unexpected error while updating password.');
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  return (
    <form onSubmit={handleSubmit} className={className} data-nmc-auth="form" noValidate>
      {shouldRequireCurrent && (
        <div data-nmc-auth="field">
          <div data-nmc-auth="label-row">
            <label htmlFor={currentPasswordId} data-nmc-auth="label">
              Current password
            </label>
            {isChangeMode && onForgotPassword && (
              <button
                type="button"
                onClick={onForgotPassword}
                data-nmc-auth="link-button"
              >
                Forgot password?
              </button>
            )}
          </div>
          <PasswordInput
            id={currentPasswordId}
            name="currentPassword"
            autoComplete="current-password"
            required
            showLabel="Show current password"
            hideLabel="Hide current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
      )}

      <div data-nmc-auth="field">
        <label htmlFor={newPasswordId} data-nmc-auth="label">
          New password
        </label>
        <PasswordInput
          id={newPasswordId}
          name="newPassword"
          autoComplete="new-password"
          required
          showLabel="Show new password"
          hideLabel="Hide new password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
      </div>

      <div data-nmc-auth="field">
        <label htmlFor={confirmPasswordId} data-nmc-auth="label">
          Confirm new password
        </label>
        <PasswordInput
          id={confirmPasswordId}
          name="confirmPassword"
          autoComplete="new-password"
          required
          showLabel="Show confirm password"
          hideLabel="Hide confirm password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
      </div>

      {error && (
        <p role="alert" data-nmc-auth="error">
          {error}
        </p>
      )}

      {statusMessage && <p data-nmc-auth="status">{statusMessage}</p>}

      <button type="submit" disabled={loading} data-nmc-auth="submit">
        {loading
          ? 'Updating password...'
          : isChangeMode
            ? 'Change password'
            : 'Set new password'}
      </button>

      {onReturn && (
        <p data-nmc-auth="footer">
          <button type="button" onClick={handleReturn} data-nmc-auth="link-button">
            {returnLabel}
          </button>
        </p>
      )}
    </form>
  );
}
