import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState, } from 'react';
import { deriveUsernameFromEmail, normalizeUsername, validateUsernameFormat, } from '../utils/username.js';
export function RegisterForm({ onSubmit, onCheckUsername, onSwitchToLogin, isSubmitting = false, minPasswordLength = 6, requireUsername = false, showUsernameField = true, autoDeriveUsernameFromEmail = true, usernameCheckDebounceMs = 400, className = '', }) {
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
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const [usernameCheck, setUsernameCheck] = useState({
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
                const result = await onCheckUsername(validation.normalized);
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
                const defaultMessage = reason === 'taken'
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
            }
            catch {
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
    const handleEmailChange = (nextEmail) => {
        setEmail(nextEmail);
        if (showUsernameField &&
            autoDeriveUsernameFromEmail &&
            !hasEditedUsernameRef.current) {
            setUsername(deriveUsernameFromEmail(nextEmail));
        }
    };
    const handleUsernameChange = (nextUsername) => {
        hasEditedUsernameRef.current = nextUsername.trim().length > 0;
        setUsername(nextUsername);
    };
    const handleSelectSuggestion = (suggestion) => {
        hasEditedUsernameRef.current = true;
        setUsername(normalizeUsername(suggestion));
        setError(null);
    };
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setStatusMessage(null);
        const trimmedName = displayName.trim();
        const trimmedEmail = email.trim();
        const trimmedUsername = username.trim();
        if (!trimmedName || !trimmedEmail || password.length < minPasswordLength) {
            setError(`Enter your name, valid email, and a password (min ${minPasswordLength} characters).`);
            return;
        }
        let normalizedUsername;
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
            if (usernameCheck.status === 'taken' ||
                usernameCheck.status === 'reserved' ||
                usernameCheck.status === 'invalid') {
                setError(usernameCheck.message);
                return;
            }
            normalizedUsername = validation.normalized;
        }
        else if (showUsernameField && requireUsername) {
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
    return (_jsxs("form", { onSubmit: handleSubmit, className: className, "data-nmc-auth": "form", noValidate: true, children: [_jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: nameId, "data-nmc-auth": "label", children: "Display name" }), _jsx("input", { id: nameId, name: "displayName", type: "text", autoComplete: "name", required: true, value: displayName, onChange: (e) => setDisplayName(e.target.value), "data-nmc-auth": "input" })] }), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: emailId, "data-nmc-auth": "label", children: "Email" }), _jsx("input", { id: emailId, name: "email", type: "email", autoComplete: "email", required: true, value: email, onChange: (e) => handleEmailChange(e.target.value), "data-nmc-auth": "input" })] }), showUsernameField && (_jsxs("div", { "data-nmc-auth": "field", children: [_jsxs("label", { htmlFor: usernameId, "data-nmc-auth": "label", children: ["Username", requireUsername ? '' : ' (optional)'] }), _jsx("input", { id: usernameId, name: "username", type: "text", autoComplete: "username", required: requireUsername, "aria-describedby": usernameCheck.status !== 'idle' ? usernameStatusId : undefined, value: username, onChange: (e) => handleUsernameChange(e.target.value), "data-nmc-auth": "input" }), usernameCheck.status === 'checking' && (_jsx("p", { id: usernameStatusId, "data-nmc-auth": "hint", children: "Checking username availability..." })), usernameCheck.status === 'available' && (_jsxs("p", { id: usernameStatusId, "data-nmc-auth": "username-available", children: ["@", usernameCheck.normalized, " is available."] })), (usernameCheck.status === 'invalid' ||
                        usernameCheck.status === 'taken' ||
                        usernameCheck.status === 'reserved' ||
                        usernameCheck.status === 'unavailable') && (_jsxs("div", { id: usernameStatusId, "data-nmc-auth": "username-feedback", children: [_jsx("p", { role: "alert", "data-nmc-auth": "error", children: usernameCheck.message }), usernameCheck.suggestions.length > 0 && (_jsxs("div", { "data-nmc-auth": "username-suggestions", children: [_jsx("span", { "data-nmc-auth": "hint", children: "Try:" }), usernameCheck.suggestions.map((suggestion) => (_jsx("button", { type: "button", onClick: () => handleSelectSuggestion(suggestion), "data-nmc-auth": "suggestion-chip", children: suggestion }, suggestion)))] }))] }))] })), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: passwordId, "data-nmc-auth": "label", children: "Password" }), _jsx("input", { id: passwordId, name: "password", type: "password", autoComplete: "new-password", required: true, value: password, onChange: (e) => setPassword(e.target.value), "data-nmc-auth": "input" })] }), error && (_jsx("p", { role: "alert", "data-nmc-auth": "error", children: error })), statusMessage && _jsx("p", { "data-nmc-auth": "status", children: statusMessage }), _jsx("button", { type: "submit", disabled: loading, "data-nmc-auth": "submit", children: loading ? 'Creating account...' : 'Create account' }), onSwitchToLogin && (_jsxs("p", { "data-nmc-auth": "footer", children: ["Already have an account?", ' ', _jsx("button", { type: "button", onClick: onSwitchToLogin, "data-nmc-auth": "link-button", children: "Sign in" })] }))] }));
}
