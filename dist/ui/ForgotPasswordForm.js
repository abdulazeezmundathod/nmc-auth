import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useState } from 'react';
import { useAuth } from './AuthProvider.js';
export function ForgotPasswordForm({ onSubmit, onReturn, returnLabel = 'Back', defaultEmail = '', isSubmitting = false, className = '', }) {
    const emailId = useId();
    const { session } = useAuth();
    const [email, setEmail] = useState(defaultEmail);
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const loading = isSubmitting || busy;
    // Prefill only when the user has not typed a custom email yet.
    useEffect(() => {
        if (!defaultEmail)
            return;
        setEmail((prev) => (prev.trim().length > 0 ? prev : defaultEmail));
    }, [defaultEmail]);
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
            }
            else {
                setStatusMessage(result.message ?? 'Reset instructions sent if the account exists.');
            }
        }
        catch {
            setError('Unexpected error while sending reset link.');
        }
        finally {
            setBusy(false);
        }
    };
    return (_jsxs("form", { onSubmit: handleSubmit, className: `space-y-4 ${className}`, "data-nmc-auth": "form", noValidate: true, children: [_jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: emailId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: "Email" }), _jsx("input", { id: emailId, name: "email", type: "email", autoComplete: "email", required: true, value: email, onChange: (e) => setEmail(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none", "data-nmc-auth": "input" })] }), error && (_jsx("p", { role: "alert", className: "rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700", "data-nmc-auth": "error", children: error })), statusMessage && (_jsx("p", { className: "rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700", "data-nmc-auth": "status", children: statusMessage })), _jsx("button", { type: "submit", disabled: loading, className: "w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60", "data-nmc-auth": "submit", children: loading ? 'Sending...' : 'Send reset link' }), onReturn && (_jsx("p", { className: "text-center text-xs text-slate-600", "data-nmc-auth": "footer", children: _jsx("button", { type: "button", onClick: handleReturn, className: "font-medium text-blue-600 hover:underline", "data-nmc-auth": "link-button", children: returnLabel }) }))] }));
}
