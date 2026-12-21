import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useState } from 'react';
export function ForgotPasswordForm({ onSubmit, onBackToLogin, isSubmitting = false, className = '', }) {
    const emailId = useId();
    const [email, setEmail] = useState('');
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const loading = isSubmitting || busy;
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
    return (_jsxs("form", { onSubmit: handleSubmit, className: `space-y-4 ${className}`, noValidate: true, children: [_jsxs("div", { children: [_jsx("label", { htmlFor: emailId, className: "block text-sm font-medium text-slate-700", children: "Email" }), _jsx("input", { id: emailId, name: "email", type: "email", autoComplete: "email", required: true, value: email, onChange: (e) => setEmail(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none" })] }), error && (_jsx("p", { role: "alert", className: "rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700", children: error })), statusMessage && (_jsx("p", { className: "rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700", children: statusMessage })), _jsx("button", { type: "submit", disabled: loading, className: "w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60", children: loading ? 'Sending...' : 'Send reset link' }), onBackToLogin && (_jsx("p", { className: "text-center text-xs text-slate-600", children: _jsx("button", { type: "button", onClick: onBackToLogin, className: "font-medium text-blue-600 hover:underline", children: "Back to sign in" }) }))] }));
}
