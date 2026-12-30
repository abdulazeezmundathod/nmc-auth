import { DEFAULT_MAX_USERNAME_LENGTH, DEFAULT_MIN_USERNAME_LENGTH, normalizeUsername, stripLeadingAt, } from '../utils/username.js';
const GENERIC_LOGIN_FAILURE_MESSAGE = 'Invalid login credentials.';
const GENERIC_RATE_LIMIT_MESSAGE = 'Too many requests. Please try again later.';
function isRecord(value) {
    return typeof value === 'object' && value !== null;
}
function isRawSupabaseSession(value) {
    if (!isRecord(value))
        return false;
    if (typeof value.access_token !== 'string' || !value.access_token)
        return false;
    if (!isRecord(value.user) || typeof value.user.id !== 'string' || !value.user.id) {
        return false;
    }
    return true;
}
function normalizeOptionalString(value) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}
function mapUsername(value) {
    const raw = normalizeOptionalString(value);
    if (!raw)
        return undefined;
    const normalized = normalizeUsername(stripLeadingAt(raw));
    return normalized.length > 0 ? normalized : raw.toLowerCase();
}
function isEmailIdentifier(value) {
    const atIndex = value.indexOf('@');
    if (atIndex <= 0)
        return false;
    const domain = value.slice(atIndex + 1);
    return domain.includes('.') && !domain.includes('@');
}
function isLikelyUsernameIdentifier(normalizedUsername) {
    return (normalizedUsername.length >= DEFAULT_MIN_USERNAME_LENGTH &&
        normalizedUsername.length <= DEFAULT_MAX_USERNAME_LENGTH &&
        /^[a-z0-9._-]+$/.test(normalizedUsername));
}
function isRateLimitedError(error) {
    const code = (error.code ?? '').toLowerCase();
    const message = (error.message ?? '').toLowerCase();
    return (error.status === 429 ||
        code === 'over_request_rate_limit' ||
        code === 'over_email_send_rate_limit' ||
        code === 'too_many_requests' ||
        code === 'rate_limit_exceeded' ||
        message.includes('rate limit') ||
        message.includes('too many requests'));
}
function isDuplicateEmailError(error) {
    const code = (error.code ?? '').toLowerCase();
    const message = (error.message ?? '').toLowerCase();
    return (code === 'email_exists' ||
        code === 'user_already_exists' ||
        code === 'user_repeated_signup' ||
        message.includes('already registered') ||
        message.includes('already exists') ||
        message.includes('email address is already') ||
        message.includes('user already registered'));
}
function classifySignUpError(error) {
    if (isRateLimitedError(error)) {
        return 'AUTH_RATE_LIMITED';
    }
    const code = (error.code ?? '').toUpperCase();
    const message = (error.message ?? '').toLowerCase();
    if (code === 'USERNAME_COOLDOWN' ||
        message.includes('username_cooldown') ||
        message.includes('username cooldown')) {
        return 'USERNAME_COOLDOWN';
    }
    if (code === 'USERNAME_LOCKED' ||
        message.includes('released_locked') ||
        message.includes('username is locked') ||
        message.includes('username_locked')) {
        return 'USERNAME_LOCKED';
    }
    const isUniqueViolation = code === '23505' ||
        code === 'USER_ALREADY_EXISTS' ||
        message.includes('duplicate key') ||
        message.includes('unique constraint') ||
        message.includes('already exists');
    if (isUniqueViolation) {
        if (message.includes('username') ||
            message.includes('profiles_username') ||
            message.includes('idx_profiles_username') ||
            message.includes('username_registry')) {
            return 'USERNAME_TAKEN';
        }
        if (message.includes('email') ||
            message.includes('users_email') ||
            message.includes('auth.users')) {
            return 'EMAIL_EXISTS';
        }
    }
    if (isDuplicateEmailError(error)) {
        return 'EMAIL_EXISTS';
    }
    return null;
}
function hasObfuscatedExistingUser(user) {
    if (!isRecord(user))
        return false;
    return Array.isArray(user.identities) && user.identities.length === 0;
}
function mapBaseSession(rawSession) {
    if (!isRawSupabaseSession(rawSession))
        return null;
    const userMetadata = isRecord(rawSession.user.user_metadata)
        ? rawSession.user.user_metadata
        : undefined;
    const appMetadata = isRecord(rawSession.user.app_metadata)
        ? rawSession.user.app_metadata
        : undefined;
    const roleFromApp = normalizeOptionalString(appMetadata?.role);
    const displayName = normalizeOptionalString(userMetadata?.display_name) ??
        normalizeOptionalString(userMetadata?.displayName);
    const username = mapUsername(userMetadata?.username);
    const sessionPendingEmail = normalizeOptionalString(rawSession.user.new_email);
    const pendingEmail = sessionPendingEmail ?? normalizeOptionalString(userMetadata?.pending_email) ?? null;
    const isAnonymous = typeof rawSession.user.is_anonymous === 'boolean'
        ? rawSession.user.is_anonymous
        : undefined;
    return {
        accessToken: rawSession.access_token,
        refreshToken: rawSession.refresh_token,
        expiresAt: rawSession.expires_at,
        user: {
            id: rawSession.user.id,
            displayName: displayName ?? null,
            email: rawSession.user.email ?? null,
            pendingEmail,
            username: username ?? null,
            isAnonymous,
            role: roleFromApp,
            metadata: userMetadata,
        },
    };
}
function createUnconfiguredAuthAdapter() {
    const unavailableError = {
        ok: false,
        message: 'Supabase environment variables are missing; authentication is disabled.',
        errorCode: 'AUTH_NOT_CONFIGURED',
    };
    return {
        async getSession() {
            return null;
        },
        async refreshSession() {
            return null;
        },
        onAuthStateChange() {
            return () => { };
        },
        async signInWithPassword() {
            return unavailableError;
        },
        async signInWithIdentifier() {
            return unavailableError;
        },
        async signInAnonymously() {
            return unavailableError;
        },
        async claimAccount() {
            return unavailableError;
        },
        async changeEmail() {
            return unavailableError;
        },
        async signUpWithPassword() {
            return unavailableError;
        },
        async resetPasswordForEmail() {
            return unavailableError;
        },
        async updatePassword() {
            return unavailableError;
        },
        async changeUsername() {
            return unavailableError;
        },
        async signOut() {
            return { ok: true, message: 'Signed out.' };
        },
    };
}
export function createSupabaseAuthAdapter(supabase, defaultRedirectToOrOptions) {
    if (!supabase) {
        return createUnconfiguredAuthAdapter();
    }
    const options = typeof defaultRedirectToOrOptions === 'string'
        ? { defaultRedirectTo: defaultRedirectToOrOptions }
        : (defaultRedirectToOrOptions ?? {});
    const hydrateSession = async (rawSession, preferProfileOverMetadata = false) => {
        const mapped = mapBaseSession(rawSession);
        if (!mapped || !options.resolveProfileFallback) {
            return mapped;
        }
        const hasSessionPendingEmail = Boolean(isRawSupabaseSession(rawSession) &&
            normalizeOptionalString(rawSession.user.new_email));
        try {
            const profile = await options.resolveProfileFallback(mapped.user.id);
            if (!profile)
                return mapped;
            const fallbackDisplayName = normalizeOptionalString(profile.display_name);
            const fallbackUsername = mapUsername(profile.username);
            const fallbackPendingEmail = normalizeOptionalString(profile.pending_email);
            return {
                ...mapped,
                user: {
                    ...mapped.user,
                    displayName: preferProfileOverMetadata
                        ? (fallbackDisplayName ?? mapped.user.displayName ?? null)
                        : (mapped.user.displayName ?? fallbackDisplayName ?? null),
                    username: preferProfileOverMetadata
                        ? (fallbackUsername ?? mapped.user.username ?? null)
                        : (mapped.user.username ?? fallbackUsername ?? null),
                    pendingEmail: hasSessionPendingEmail
                        ? mapped.user.pendingEmail
                        : preferProfileOverMetadata
                            ? (fallbackPendingEmail ?? mapped.user.pendingEmail ?? null)
                            : (mapped.user.pendingEmail ?? fallbackPendingEmail ?? null),
                },
            };
        }
        catch {
            return mapped;
        }
    };
    const signInWithPasswordInternal = async (email, password, maskProviderMessage = false) => {
        const { error } = await supabase.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
        });
        if (error) {
            if (isRateLimitedError(error)) {
                return {
                    ok: false,
                    message: GENERIC_RATE_LIMIT_MESSAGE,
                    errorCode: 'AUTH_RATE_LIMITED',
                };
            }
            return {
                ok: false,
                message: maskProviderMessage ? GENERIC_LOGIN_FAILURE_MESSAGE : error.message,
                errorCode: maskProviderMessage
                    ? 'AUTH_SIGN_IN_FAILED'
                    : (error.code ?? 'AUTH_SIGN_IN_FAILED'),
            };
        }
        return { ok: true, message: 'Signed in successfully.' };
    };
    const adapter = {
        async getSession() {
            const { data, error } = await supabase.auth.getSession();
            if (error)
                return null;
            return hydrateSession(data.session, true);
        },
        async refreshSession() {
            const authWithRefresh = supabase.auth;
            if (authWithRefresh.refreshSession) {
                const { data, error } = await authWithRefresh.refreshSession();
                if (!error && data?.session) {
                    return hydrateSession(data.session, true);
                }
            }
            const { data, error } = await supabase.auth.getSession();
            if (error)
                return null;
            return hydrateSession(data.session, true);
        },
        onAuthStateChange(callback) {
            let eventSequence = 0;
            const { data } = supabase.auth.onAuthStateChange((event, session) => {
                const currentSequence = ++eventSequence;
                const preferProfile = event === 'INITIAL_SESSION' ||
                    event === 'SIGNED_IN' ||
                    event === 'USER_UPDATED' ||
                    event === 'TOKEN_REFRESHED';
                void hydrateSession(session, preferProfile).then((hydrated) => {
                    // Drop stale async profile resolutions superseded by a newer auth event.
                    if (currentSequence !== eventSequence)
                        return;
                    callback(hydrated);
                });
            });
            return () => {
                eventSequence += 1;
                data.subscription.unsubscribe();
            };
        },
        signInWithPassword: (email, password) => signInWithPasswordInternal(email, password, false),
        async signInWithIdentifier(identifier, password) {
            const trimmed = identifier.trim();
            if (!trimmed) {
                return {
                    ok: false,
                    message: GENERIC_LOGIN_FAILURE_MESSAGE,
                    errorCode: 'AUTH_SIGN_IN_FAILED',
                };
            }
            if (isEmailIdentifier(trimmed)) {
                return signInWithPasswordInternal(trimmed, password, false);
            }
            if (!options.resolveEmailForUsername) {
                return {
                    ok: false,
                    message: 'Username sign-in is not configured for this adapter.',
                    errorCode: 'AUTH_IDENTIFIER_UNSUPPORTED',
                };
            }
            const normalizedUsername = normalizeUsername(stripLeadingAt(trimmed));
            if (!normalizedUsername || !isLikelyUsernameIdentifier(normalizedUsername)) {
                return {
                    ok: false,
                    message: GENERIC_LOGIN_FAILURE_MESSAGE,
                    errorCode: 'AUTH_SIGN_IN_FAILED',
                };
            }
            let resolvedEmail = null;
            try {
                resolvedEmail = await options.resolveEmailForUsername(normalizedUsername);
            }
            catch {
                return {
                    ok: false,
                    message: GENERIC_LOGIN_FAILURE_MESSAGE,
                    errorCode: 'AUTH_SIGN_IN_FAILED',
                };
            }
            const normalizedEmail = normalizeOptionalString(resolvedEmail);
            if (!normalizedEmail) {
                return {
                    ok: false,
                    message: GENERIC_LOGIN_FAILURE_MESSAGE,
                    errorCode: 'AUTH_SIGN_IN_FAILED',
                };
            }
            return signInWithPasswordInternal(normalizedEmail, password, true);
        },
        async signInAnonymously(anonymousOptions) {
            const authWithAnon = supabase.auth;
            if (!authWithAnon.signInAnonymously) {
                return {
                    ok: false,
                    message: 'Anonymous sign-in is not supported by this Supabase client.',
                    errorCode: 'AUTH_IDENTIFIER_UNSUPPORTED',
                };
            }
            const { error } = await authWithAnon.signInAnonymously(anonymousOptions?.metadata
                ? { options: { data: anonymousOptions.metadata } }
                : undefined);
            if (error) {
                if (isRateLimitedError(error)) {
                    return {
                        ok: false,
                        message: GENERIC_RATE_LIMIT_MESSAGE,
                        errorCode: 'AUTH_RATE_LIMITED',
                    };
                }
                return {
                    ok: false,
                    message: error.message ?? 'Could not start a guest session.',
                    errorCode: error.code ?? 'AUTH_SIGN_IN_FAILED',
                };
            }
            return { ok: true, message: 'Guest session started.' };
        },
        async claimAccount(input) {
            const normalizedEmail = input.email.trim().toLowerCase();
            if (!isEmailIdentifier(normalizedEmail)) {
                return {
                    ok: false,
                    message: 'Please enter a valid email address.',
                    errorCode: 'AUTH_SIGN_UP_FAILED',
                };
            }
            const metadata = {};
            const displayName = normalizeOptionalString(input.displayName);
            const username = mapUsername(input.username);
            if (displayName)
                metadata.display_name = displayName;
            if (username)
                metadata.username = username;
            const { data, error } = await supabase.auth.updateUser({
                email: normalizedEmail,
                password: input.password,
                ...(Object.keys(metadata).length > 0 ? { data: metadata } : {}),
            });
            if (error) {
                if (isRateLimitedError(error)) {
                    return {
                        ok: false,
                        message: GENERIC_RATE_LIMIT_MESSAGE,
                        errorCode: 'AUTH_RATE_LIMITED',
                    };
                }
                const classified = classifySignUpError(error);
                if (classified === 'EMAIL_EXISTS') {
                    return {
                        ok: false,
                        message: `If ${normalizedEmail} is already registered, sign in to that account instead.`,
                        errorCode: 'CLAIM_CONFLICT',
                    };
                }
                if (classified === 'USERNAME_TAKEN' || classified === 'USERNAME_LOCKED') {
                    return {
                        ok: false,
                        message: classified === 'USERNAME_LOCKED'
                            ? 'This username is permanently locked and cannot be reused.'
                            : 'This username is taken. Please choose another.',
                        errorCode: classified,
                    };
                }
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_SIGN_UP_FAILED',
                };
            }
            const user = data?.user;
            return {
                ok: true,
                requiresVerification: true,
                pendingEmail: normalizeOptionalString(user?.new_email) ?? normalizedEmail,
                userId: user?.id,
                message: `Verification link sent to ${normalizedEmail}. Confirm your email to finish claiming this account.`,
            };
        },
        async changeEmail(input) {
            const normalizedEmail = input.newEmail.trim().toLowerCase();
            if (!isEmailIdentifier(normalizedEmail)) {
                return {
                    ok: false,
                    message: 'Please enter a valid email address.',
                    errorCode: 'AUTH_UPDATE_PASSWORD_FAILED',
                };
            }
            const targetRedirect = input.redirectTo ?? options.defaultRedirectTo;
            const { data, error } = await supabase.auth.updateUser({ email: normalizedEmail }, targetRedirect ? { emailRedirectTo: targetRedirect } : undefined);
            if (error) {
                if (isRateLimitedError(error)) {
                    return {
                        ok: false,
                        message: GENERIC_RATE_LIMIT_MESSAGE,
                        errorCode: 'AUTH_RATE_LIMITED',
                    };
                }
                if (isDuplicateEmailError(error)) {
                    return {
                        ok: false,
                        message: `If ${normalizedEmail} is available, a confirmation link will be sent.`,
                        errorCode: 'EMAIL_EXISTS',
                    };
                }
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_SIGN_UP_FAILED',
                };
            }
            const user = data?.user;
            return {
                ok: true,
                pendingEmail: normalizeOptionalString(user?.new_email) ?? normalizedEmail,
                requiresDualConfirmation: true,
                message: `Confirmation link sent to ${normalizedEmail}.`,
            };
        },
        async signUpWithPassword(email, password, metadata) {
            const normalizedEmail = email.trim().toLowerCase();
            const normalizedMetadata = { ...metadata };
            const displayName = normalizeOptionalString(metadata?.display_name) ??
                normalizeOptionalString(metadata?.displayName);
            const username = mapUsername(metadata?.username);
            if (displayName) {
                normalizedMetadata.display_name = displayName;
            }
            if (username) {
                normalizedMetadata.username = username;
            }
            const { data, error } = await supabase.auth.signUp({
                email: normalizedEmail,
                password,
                options: Object.keys(normalizedMetadata).length > 0
                    ? { data: normalizedMetadata }
                    : undefined,
            });
            if (error) {
                const signUpErrorCode = classifySignUpError(error);
                if (signUpErrorCode === 'AUTH_RATE_LIMITED') {
                    return {
                        ok: false,
                        message: GENERIC_RATE_LIMIT_MESSAGE,
                        errorCode: 'AUTH_RATE_LIMITED',
                    };
                }
                if (signUpErrorCode === 'USERNAME_COOLDOWN') {
                    return {
                        ok: false,
                        message: 'Username was changed recently. Please wait before trying again.',
                        errorCode: 'USERNAME_COOLDOWN',
                    };
                }
                if (signUpErrorCode === 'USERNAME_LOCKED') {
                    return {
                        ok: false,
                        message: 'This username is permanently locked and cannot be reused.',
                        errorCode: 'USERNAME_LOCKED',
                    };
                }
                if (signUpErrorCode === 'USERNAME_TAKEN') {
                    return {
                        ok: false,
                        message: 'This username is taken. Please choose another.',
                        errorCode: 'USERNAME_TAKEN',
                    };
                }
                if (signUpErrorCode === 'EMAIL_EXISTS') {
                    return {
                        ok: false,
                        message: `If ${normalizedEmail} is correct, check your email or use Sign in / Password reset to access your account.`,
                        errorCode: 'EMAIL_EXISTS',
                    };
                }
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_SIGN_UP_FAILED',
                };
            }
            if (hasObfuscatedExistingUser(data?.user)) {
                return {
                    ok: false,
                    message: `If ${normalizedEmail} is correct, check your email or use Sign in / Password reset to access your account.`,
                    errorCode: 'EMAIL_EXISTS',
                };
            }
            return {
                ok: true,
                message: `Account created for ${normalizedEmail}. Check your inbox to verify your email, then sign in.`,
            };
        },
        async resetPasswordForEmail(email, redirectTo) {
            const targetRedirect = redirectTo ?? options.defaultRedirectTo;
            const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), targetRedirect ? { redirectTo: targetRedirect } : undefined);
            if (error) {
                if (isRateLimitedError(error)) {
                    return {
                        ok: false,
                        message: GENERIC_RATE_LIMIT_MESSAGE,
                        errorCode: 'AUTH_RATE_LIMITED',
                    };
                }
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_RESET_FAILED',
                };
            }
            return {
                ok: true,
                message: 'Password reset link sent to your email.',
            };
        },
        async updatePassword(newPassword) {
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) {
                if (isRateLimitedError(error)) {
                    return {
                        ok: false,
                        message: GENERIC_RATE_LIMIT_MESSAGE,
                        errorCode: 'AUTH_RATE_LIMITED',
                    };
                }
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_UPDATE_PASSWORD_FAILED',
                };
            }
            return {
                ok: true,
                message: 'Password updated successfully.',
            };
        },
        async changeUsername(input) {
            if (!options.changeUsername) {
                return {
                    ok: false,
                    message: 'Username changes are not supported by this adapter.',
                    errorCode: 'AUTH_IDENTIFIER_UNSUPPORTED',
                };
            }
            const normalizedUsername = normalizeUsername(stripLeadingAt(input.newUsername));
            if (!normalizedUsername) {
                return {
                    ok: false,
                    message: 'Username must start and end with a letter or number.',
                    errorCode: 'USERNAME_INVALID',
                };
            }
            try {
                return await options.changeUsername({
                    ...input,
                    newUsername: normalizedUsername,
                });
            }
            catch {
                return {
                    ok: false,
                    message: 'Could not update username right now.',
                    errorCode: 'USERNAME_CHANGE_FAILED',
                };
            }
        },
        async signOut() {
            const { error } = await supabase.auth.signOut();
            if (error) {
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_SIGN_OUT_FAILED',
                };
            }
            return { ok: true, message: 'Signed out.' };
        },
    };
    return adapter;
}
