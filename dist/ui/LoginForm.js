import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useState } from 'react';
import { PasswordInput } from './PasswordInput.js';
export function LoginForm({ onSubmit, onSwitchToRegister, onSwitchToForgotPassword, isSubmitting = false, className = '', }) {
    const emailId = useId();
    const passwordId = useId();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const loading = isSubmitting || busy;
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        const trimmedEmail = email.trim();
        if (!trimmedEmail || !password) {
            setError('Email and password are required.');
            return;
        }
        setBusy(true);
        try {
            const result = await onSubmit({ email: trimmedEmail, password });
            if (!result.ok) {
                setError(result.message ?? 'Sign in failed.');
            }
        }
        catch {
            setError('Unexpected error while signing in.');
        }
        finally {
            setBusy(false);
        }
    };
    return (_jsxs("form", { onSubmit: handleSubmit, className: `space-y-4 ${className}`, "data-nmc-auth": "form", noValidate: true, children: [_jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: emailId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: "Email" }), _jsx("input", { id: emailId, name: "email", type: "email", autoComplete: "email", required: true, value: email, onChange: (e) => setEmail(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none", "data-nmc-auth": "input" })] }), _jsxs("div", { "data-nmc-auth": "field", children: [_jsxs("div", { className: "flex items-center justify-between", "data-nmc-auth": "label-row", children: [_jsx("label", { htmlFor: passwordId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: "Password" }), onSwitchToForgotPassword && (_jsx("button", { type: "button", onClick: onSwitchToForgotPassword, className: "text-xs font-medium text-blue-600 hover:underline", "data-nmc-auth": "link-button", children: "Forgot password?" }))] }), _jsx(PasswordInput, { id: passwordId, name: "password", autoComplete: "current-password", required: true, value: password, onChange: (e) => setPassword(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 pr-10 text-sm text-slate-900 focus:border-blue-600 focus:outline-none" })] }), error && (_jsx("p", { role: "alert", className: "rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700", "data-nmc-auth": "error", children: error })), _jsx("button", { type: "submit", disabled: loading, className: "w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60", "data-nmc-auth": "submit", children: loading ? 'Signing in...' : 'Sign in' }), onSwitchToRegister && (_jsxs("p", { className: "text-center text-xs text-slate-600", "data-nmc-auth": "footer", children: ["Don't have an account?", ' ', _jsx("button", { type: "button", onClick: onSwitchToRegister, className: "font-medium text-blue-600 hover:underline", "data-nmc-auth": "link-button", children: "Create one" })] }))] }));
}
