import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from 'react';
import { normalizeUsername, stripLeadingAt } from '../utils/username.js';
import { PasswordInput } from './PasswordInput.js';
function isValidEmail(value) {
    const atIndex = value.indexOf('@');
    if (atIndex <= 0)
        return false;
    const domain = value.slice(atIndex + 1);
    return domain.includes('.') && !domain.includes('@');
}
export function ClaimAccountForm({ onSubmit, onSwitchToLogin, requireUsername = false, showDisplayNameField = true, minPasswordLength = 8, isSubmitting = false, className = '', }) {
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
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
    const [showSignInHint, setShowSignInHint] = useState(false);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);
    const locked = isSubmitting || busy;
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (locked)
            return;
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
            if (!mountedRef.current)
                return;
            if (!result.ok) {
                setError(result.message ?? 'Could not claim account.');
                setShowSignInHint(result.errorCode === 'CLAIM_CONFLICT');
                return;
            }
            setStatusMessage(result.message ??
                `Verification link sent to ${result.pendingEmail ?? normalizedEmail}.`);
            setPassword('');
        }
        catch {
            if (mountedRef.current) {
                setError('Unexpected error while claiming account.');
            }
        }
        finally {
            if (mountedRef.current) {
                setBusy(false);
            }
        }
    };
    return (_jsxs("form", { onSubmit: handleSubmit, className: `space-y-4 ${className}`, "data-nmc-auth": "form", "aria-busy": locked, noValidate: true, children: [showDisplayNameField && (_jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: displayNameId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: "Display name" }), _jsx("input", { id: displayNameId, name: "displayName", type: "text", autoComplete: "name", placeholder: "Your name", disabled: locked, value: displayName, onChange: (e) => setDisplayName(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none", "data-nmc-auth": "input" })] })), _jsxs("div", { "data-nmc-auth": "field", children: [_jsxs("label", { htmlFor: usernameId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: ["Username", requireUsername ? '' : ' (optional)'] }), _jsx("input", { id: usernameId, name: "username", type: "text", autoComplete: "username", placeholder: "your_handle", required: requireUsername, disabled: locked, value: username, onChange: (e) => setUsername(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none", "data-nmc-auth": "input" })] }), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: emailId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: "Email address" }), _jsx("input", { id: emailId, name: "email", type: "email", autoComplete: "email", placeholder: "name@example.com", required: true, disabled: locked, value: email, onChange: (e) => setEmail(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none", "data-nmc-auth": "input" })] }), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: passwordId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: "Password" }), _jsx(PasswordInput, { id: passwordId, name: "password", autoComplete: "new-password", required: true, disabled: locked, value: password, onChange: (e) => setPassword(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none" })] }), error && (_jsxs("div", { className: "space-y-1", children: [_jsx("p", { id: messageId, role: "alert", className: "rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700", "data-nmc-auth": "error", children: error }), showSignInHint && onSwitchToLogin && (_jsxs("p", { className: "text-xs text-slate-600", "data-nmc-auth": "hint", children: ["Already have an account?", ' ', _jsx("button", { type: "button", disabled: locked, onClick: onSwitchToLogin, className: "font-medium text-blue-600 hover:underline", "data-nmc-auth": "link-button", children: "Sign in instead" })] }))] })), !error && statusMessage && (_jsx("p", { id: messageId, role: "status", className: "rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700", "data-nmc-auth": "status", children: statusMessage })), _jsx("button", { type: "submit", disabled: locked, className: "w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60", "data-nmc-auth": "submit", children: locked ? 'Claiming account...' : 'Claim account' }), onSwitchToLogin && (_jsxs("p", { className: "text-center text-xs text-slate-600", "data-nmc-auth": "footer", children: ["Already have an account?", ' ', _jsx("button", { type: "button", disabled: locked, onClick: onSwitchToLogin, className: "font-medium text-blue-600 hover:underline", "data-nmc-auth": "link-button", children: "Sign in" })] }))] }));
}
