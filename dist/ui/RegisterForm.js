import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useState } from 'react';
export function RegisterForm({ onSubmit, onSwitchToLogin, isSubmitting = false, minPasswordLength = 6, requireUsername = false, showUsernameField = true, className = '', }) {
    const nameId = useId();
    const emailId = useId();
    const usernameId = useId();
    const passwordId = useId();
    const [displayName, setDisplayName] = useState('');
    const [email, setEmail] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const loading = isSubmitting || busy;
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setStatusMessage(null);
        const trimmedName = displayName.trim();
        const trimmedEmail = email.trim();
        const normalizedUsername = username.trim().toLowerCase() || undefined;
        if (!trimmedName || !trimmedEmail || password.length < minPasswordLength) {
            setError(`Enter your name, valid email, and a password (min ${minPasswordLength} characters).`);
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
            }
            else if (result.message) {
                setStatusMessage(result.message);
            }
        }
        catch {
            setError('Unexpected error while registering.');
        }
        finally {
            setBusy(false);
        }
    };
    return (_jsxs("form", { onSubmit: handleSubmit, className: `space-y-4 ${className}`, noValidate: true, children: [_jsxs("div", { children: [_jsx("label", { htmlFor: nameId, className: "block text-sm font-medium text-slate-700", children: "Display name" }), _jsx("input", { id: nameId, name: "displayName", type: "text", autoComplete: "name", required: true, value: displayName, onChange: (e) => setDisplayName(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none" })] }), _jsxs("div", { children: [_jsx("label", { htmlFor: emailId, className: "block text-sm font-medium text-slate-700", children: "Email" }), _jsx("input", { id: emailId, name: "email", type: "email", autoComplete: "email", required: true, value: email, onChange: (e) => setEmail(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none" })] }), showUsernameField && (_jsxs("div", { children: [_jsxs("label", { htmlFor: usernameId, className: "block text-sm font-medium text-slate-700", children: ["Username", requireUsername ? '' : ' (optional)'] }), _jsx("input", { id: usernameId, name: "username", type: "text", autoComplete: "username", required: requireUsername, value: username, onChange: (e) => setUsername(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none" })] })), _jsxs("div", { children: [_jsx("label", { htmlFor: passwordId, className: "block text-sm font-medium text-slate-700", children: "Password" }), _jsx("input", { id: passwordId, name: "password", type: "password", autoComplete: "new-password", required: true, value: password, onChange: (e) => setPassword(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none" })] }), error && (_jsx("p", { role: "alert", className: "rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700", children: error })), statusMessage && (_jsx("p", { className: "rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700", children: statusMessage })), _jsx("button", { type: "submit", disabled: loading, className: "w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60", children: loading ? 'Creating account...' : 'Create account' }), onSwitchToLogin && (_jsxs("p", { className: "text-center text-xs text-slate-600", children: ["Already have an account?", ' ', _jsx("button", { type: "button", onClick: onSwitchToLogin, className: "font-medium text-blue-600 hover:underline", children: "Sign in" })] }))] }));
}
