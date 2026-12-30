import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from 'react';
function isValidEmail(value) {
    const atIndex = value.indexOf('@');
    if (atIndex <= 0)
        return false;
    const domain = value.slice(atIndex + 1);
    return domain.includes('.') && !domain.includes('@');
}
export function ChangeEmailForm({ currentEmail, pendingEmail, onSubmit, onCancel, isSubmitting = false, className = '', }) {
    const emailId = useId();
    const messageId = useId();
    const mountedRef = useRef(true);
    const [newEmail, setNewEmail] = useState('');
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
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
        const normalized = newEmail.trim().toLowerCase();
        if (!normalized || !isValidEmail(normalized)) {
            setError('Please enter a valid email address.');
            return;
        }
        if (currentEmail && normalized === currentEmail.trim().toLowerCase()) {
            setError('New email must be different from your current email.');
            return;
        }
        setBusy(true);
        try {
            const result = await onSubmit({ newEmail: normalized });
            if (!mountedRef.current)
                return;
            if (!result.ok) {
                setError(result.message ?? 'Could not request email change.');
                return;
            }
            setStatusMessage(result.message ??
                `Confirmation link sent to ${result.pendingEmail ?? normalized}.`);
            setNewEmail('');
        }
        catch {
            if (mountedRef.current) {
                setError('Unexpected error while updating email.');
            }
        }
        finally {
            if (mountedRef.current) {
                setBusy(false);
            }
        }
    };
    return (_jsxs("form", { onSubmit: handleSubmit, className: `space-y-4 ${className}`, "data-nmc-auth": "form", "aria-busy": locked, noValidate: true, children: [(currentEmail || pendingEmail) && (_jsxs("div", { className: "space-y-1", "data-nmc-auth": "meta-list", children: [currentEmail && (_jsxs("p", { className: "text-xs text-slate-600", "data-nmc-auth": "hint", children: ["Current email: ", _jsx("strong", { children: currentEmail })] })), pendingEmail && (_jsxs("p", { className: "text-xs text-slate-600", "data-nmc-auth": "hint", children: ["Pending verification: ", _jsx("strong", { children: pendingEmail })] }))] })), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: emailId, className: "block text-sm font-medium text-slate-700", "data-nmc-auth": "label", children: "New email address" }), _jsx("input", { id: emailId, name: "newEmail", type: "email", autoComplete: "email", placeholder: "new-email@example.com", required: true, disabled: locked, "aria-invalid": Boolean(error), "aria-describedby": error || statusMessage ? messageId : undefined, value: newEmail, onChange: (e) => setNewEmail(e.target.value), className: "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none", "data-nmc-auth": "input" })] }), error && (_jsx("p", { id: messageId, role: "alert", className: "rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700", "data-nmc-auth": "error", children: error })), !error && statusMessage && (_jsx("p", { id: messageId, role: "status", className: "rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700", "data-nmc-auth": "status", children: statusMessage })), _jsx("button", { type: "submit", disabled: locked, className: "w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60", "data-nmc-auth": "submit", children: locked ? 'Sending confirmation...' : 'Update email' }), onCancel && (_jsx("p", { className: "text-center text-xs text-slate-600", "data-nmc-auth": "footer", children: _jsx("button", { type: "button", disabled: locked, onClick: onCancel, className: "font-medium text-blue-600 hover:underline", "data-nmc-auth": "link-button", children: "Cancel" }) }))] }));
}
