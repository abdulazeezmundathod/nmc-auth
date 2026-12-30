import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useId, useRef, useState, } from 'react';
import { deriveUsernameFromEmail, normalizeUsername, validateUsernameFormat, } from '../utils/username.js';
import { PasswordInput } from './PasswordInput.js';
import { validatePasswordInput } from './passwordValidation.js';
function deriveUsernameCandidate(emailOrUsername) {
    const withoutDomain = emailOrUsername.includes('@')
        ? (emailOrUsername.split('@')[0] ?? '')
        : emailOrUsername;
    return deriveUsernameFromEmail(`${withoutDomain}@local.invalid`);
}
export function RegisterForm({ onSubmit, onCheckUsername, onSwitchToLogin, isSubmitting = false, minPasswordLength = 6, requireUsername = false, showUsernameField = true, showConfirmPassword = true, requireConfirmPassword, autoDeriveUsernameFromEmail = true, usernameCheckDebounceMs = 400, className = '', }) {
    const nameId = useId();
    const emailId = useId();
    const usernameId = useId();
    const passwordId = useId();
    const confirmPasswordId = useId();
    const usernameStatusId = useId();
    const emailInputRef = useRef(null);
    const usernameInputRef = useRef(null);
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
    const [error, setError] = useState(null);
    const [statusMessage, setStatusMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    const [usernameCheck, setUsernameCheck] = useState({
        status: 'idle',
    });
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);
    const loading = isSubmitting || busy;
    const syncDerivedUsernameFromEmail = useCallback((nextEmail) => {
        if (!showUsernameField ||
            !autoDeriveUsernameFromEmail ||
            hasEditedUsernameRef.current) {
            return;
        }
        const derived = deriveUsernameCandidate(nextEmail);
        setUsername((prev) => (prev === derived ? prev : derived));
    }, [autoDeriveUsernameFromEmail, showUsernameField]);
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
            }
            else {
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
                const result = await onCheckUsername(validation.normalized);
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
    const handleEmailChange = (nextEmail) => {
        setEmail(nextEmail);
        syncDerivedUsernameFromEmail(nextEmail);
    };
    const handleUsernameChange = (nextUsername) => {
        const cleaned = nextUsername.includes('@')
            ? deriveUsernameCandidate(nextUsername)
            : nextUsername;
        hasEditedUsernameRef.current = cleaned.trim().length > 0;
        setUsername(cleaned);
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
        let normalizedUsername;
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
                email: effectiveEmail,
                password,
            });
            if (!mountedRef.current)
                return;
            if (!result.ok) {
                setError(result.message ?? 'Registration failed.');
            }
            else if (result.message) {
                setStatusMessage(result.message);
            }
        }
        catch {
            if (mountedRef.current) {
                setError('Unexpected error while registering.');
            }
        }
        finally {
            if (mountedRef.current) {
                setBusy(false);
            }
        }
    };
    return (_jsxs("form", { onSubmit: handleSubmit, className: className, "data-nmc-auth": "form", noValidate: true, children: [_jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: nameId, "data-nmc-auth": "label", children: "Display name" }), _jsx("input", { id: nameId, name: "displayName", type: "text", autoComplete: "name", required: true, value: displayName, onChange: (e) => setDisplayName(e.target.value), "data-nmc-auth": "input" })] }), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: emailId, "data-nmc-auth": "label", children: "Email" }), _jsx("input", { ref: emailInputRef, id: emailId, name: "email", type: "email", autoComplete: "email", required: true, value: email, onChange: (e) => handleEmailChange(e.target.value), onInput: (e) => handleEmailChange(e.currentTarget.value), onBlur: reconcileDomAutofill, "data-nmc-auth": "input" })] }), showUsernameField && (_jsxs("div", { "data-nmc-auth": "field", children: [_jsxs("label", { htmlFor: usernameId, "data-nmc-auth": "label", children: ["Username", requireUsername ? '' : ' (optional)'] }), _jsx("input", { ref: usernameInputRef, id: usernameId, name: "username", type: "text", autoComplete: "username", required: requireUsername, "aria-describedby": usernameCheck.status !== 'idle' ? usernameStatusId : undefined, value: username, onChange: (e) => handleUsernameChange(e.target.value), onInput: (e) => handleUsernameChange(e.currentTarget.value), onBlur: reconcileDomAutofill, "data-nmc-auth": "input" }), usernameCheck.status === 'checking' && (_jsx("p", { id: usernameStatusId, "data-nmc-auth": "hint", children: "Checking username availability..." })), usernameCheck.status === 'available' && (_jsxs("p", { id: usernameStatusId, "data-nmc-auth": "username-available", children: ["@", usernameCheck.normalized, " is available."] })), (usernameCheck.status === 'invalid' ||
                        usernameCheck.status === 'taken' ||
                        usernameCheck.status === 'reserved' ||
                        usernameCheck.status === 'unavailable') && (_jsxs("div", { id: usernameStatusId, "data-nmc-auth": "username-feedback", children: [_jsx("p", { role: "alert", "data-nmc-auth": "error", children: usernameCheck.message }), usernameCheck.suggestions.length > 0 && (_jsxs("div", { "data-nmc-auth": "username-suggestions", children: [_jsx("span", { "data-nmc-auth": "hint", children: "Try:" }), usernameCheck.suggestions.map((suggestion) => (_jsx("button", { type: "button", onClick: () => handleSelectSuggestion(suggestion), "data-nmc-auth": "suggestion-chip", children: suggestion }, suggestion)))] }))] }))] })), _jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: passwordId, "data-nmc-auth": "label", children: "Password" }), _jsx(PasswordInput, { id: passwordId, name: "password", autoComplete: "new-password", required: true, value: password, onChange: (e) => setPassword(e.target.value) })] }), shouldShowConfirm && (_jsxs("div", { "data-nmc-auth": "field", children: [_jsx("label", { htmlFor: confirmPasswordId, "data-nmc-auth": "label", children: "Confirm password" }), _jsx(PasswordInput, { id: confirmPasswordId, name: "confirmPassword", autoComplete: "new-password", required: shouldRequireConfirm, showLabel: "Show confirm password", hideLabel: "Hide confirm password", value: confirmPassword, onChange: (e) => setConfirmPassword(e.target.value) })] })), error && (_jsx("p", { role: "alert", "data-nmc-auth": "error", children: error })), statusMessage && _jsx("p", { "data-nmc-auth": "status", children: statusMessage }), _jsx("button", { type: "submit", disabled: loading, "data-nmc-auth": "submit", children: loading ? 'Creating account...' : 'Create account' }), onSwitchToLogin && (_jsxs("p", { "data-nmc-auth": "footer", children: ["Already have an account?", ' ', _jsx("button", { type: "button", onClick: onSwitchToLogin, "data-nmc-auth": "link-button", children: "Sign in" })] }))] }));
}
