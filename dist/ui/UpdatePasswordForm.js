import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from './AuthProvider.js';
import { PasswordInput } from './PasswordInput.js';
import { validatePasswordInput } from './passwordValidation.js';
export function UpdatePasswordForm({ mode = 'change', requireCurrentPassword, onSubmit, onForgotPassword, onReturn, returnLabel = 'Back', isSubmitting = false, minPasswordLength = 6, className = '', }) {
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
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);
    const loading = isSubmitting || busy;
    const handleReturn = () => {
        if (!onReturn)
            return;
        const isAuthenticated = Boolean(session);
        const state = {
            context: isAuthenticated ? 'authenticated' : 'unauthenticated',
            isAuthenticated,
            session,
        };
        onReturn(state);
    };
    const handleSubmit = async (e) => {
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
            if (!mountedRef.current)
                return;
            if (!result.ok) {
                setError(result.message ?? 'Could not update password.');
                return;
            }
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setStatusMessage(result.message ?? 'Password updated successfully.');
        }
        catch {
            if (mountedRef.current) {
                setError('Unexpected error while updating password.');
            }
        }
        finally {
            if (mountedRef.current) {
                setBusy(false);
            }
        }
    };
    return (_jsxs("form", { onSubmit: handleSubmit, className: className, "data-nmc-auth": "form", noValidate: true, children: [shouldRequireCurrent && (_jsxs("div", { "data-nmc-auth": "field", children: [_jsxs("div", { "data-nmc-auth": "label-row", children: [_jsx("label", { htmlFor: currentPasswordId, "data-nmc-auth": "label", children: "Current password" }), isChangeMode && onForgotPassword && (_jsx("button", { type: "button", onClick: onForgotPassword, "data-nmc-auth": "link-button", children: "Forgot password?" }))] }), _jsx(PasswordInput, { id: currentPasswordId, name: "currentPassword", autoComplete: "current-password", required: true, showLabel: "Show current password", hideLabel: "Hide current password", value: currentPassword, onChange: (e) => setCurrentPassword(e.target.value) })] })), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: newPasswordId, "data-nmc-auth": "label", children: "New password" }), _jsx(PasswordInput, { id: newPasswordId, name: "newPassword", autoComplete: "new-password", required: true, showLabel: "Show new password", hideLabel: "Hide new password", value: newPassword, onChange: (e) => setNewPassword(e.target.value) })] }), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: confirmPasswordId, "data-nmc-auth": "label", children: "Confirm new password" }), _jsx(PasswordInput, { id: confirmPasswordId, name: "confirmPassword", autoComplete: "new-password", required: true, showLabel: "Show confirm password", hideLabel: "Hide confirm password", value: confirmPassword, onChange: (e) => setConfirmPassword(e.target.value) })] }), error && (_jsx("p", { role: "alert", "data-nmc-auth": "error", children: error })), statusMessage && _jsx("p", { "data-nmc-auth": "status", children: statusMessage }), _jsx("button", { type: "submit", disabled: loading, "data-nmc-auth": "submit", children: loading
                    ? 'Updating password...'
                    : isChangeMode
                        ? 'Change password'
                        : 'Set new password' }), onReturn && (_jsx("p", { "data-nmc-auth": "footer", children: _jsx("button", { type: "button", onClick: handleReturn, "data-nmc-auth": "link-button", children: returnLabel }) }))] }));
}
