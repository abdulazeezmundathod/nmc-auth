import { normalizeUsername } from '../utils/username.js';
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
    const normalized = normalizeUsername(raw);
    return normalized.length > 0 ? normalized : raw.toLowerCase();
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
    const code = (error.code ?? '').toUpperCase();
    const message = (error.message ?? '').toLowerCase();
    if (code === 'USERNAME_LOCKED' ||
        message.includes('released_locked') ||
        message.includes('username is locked') ||
        message.includes('username_locked')) {
        return 'USERNAME_LOCKED';
    }
    // PostgreSQL 23505 (unique_violation) and Supabase/PostgREST duplicate indicators.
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
    if (!user || typeof user !== 'object')
        return false;
    const record = user;
    return Array.isArray(record.identities) && record.identities.length === 0;
}
function mapBaseSession(rawSession) {
    if (!rawSession)
        return null;
    const roleFromApp = normalizeOptionalString(rawSession.user.app_metadata?.role);
    const displayName = normalizeOptionalString(rawSession.user.user_metadata?.display_name) ??
        normalizeOptionalString(rawSession.user.user_metadata?.displayName);
    const username = mapUsername(rawSession.user.user_metadata?.username);
    return {
        accessToken: rawSession.access_token,
        refreshToken: rawSession.refresh_token,
        expiresAt: rawSession.expires_at,
        user: {
            id: rawSession.user.id,
            displayName: displayName ?? null,
            email: rawSession.user.email ?? null,
            username: username ?? null,
            role: roleFromApp,
            metadata: rawSession.user.user_metadata,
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
        onAuthStateChange() {
            return () => { };
        },
        async signInWithPassword() {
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
    const hydrateSession = async (rawSession) => {
        const mapped = mapBaseSession(rawSession);
        if (!mapped || !options.resolveProfileFallback) {
            return mapped;
        }
        const needsDisplayName = !mapped.user.displayName;
        const needsUsername = !mapped.user.username;
        if (!needsDisplayName && !needsUsername) {
            return mapped;
        }
        try {
            const profile = await options.resolveProfileFallback(mapped.user.id);
            if (!profile)
                return mapped;
            const fallbackDisplayName = normalizeOptionalString(profile.display_name);
            const fallbackUsername = mapUsername(profile.username);
            return {
                ...mapped,
                user: {
                    ...mapped.user,
                    displayName: mapped.user.displayName ?? fallbackDisplayName ?? null,
                    username: mapped.user.username ?? fallbackUsername ?? null,
                },
            };
        }
        catch {
            return mapped;
        }
    };
    return {
        async getSession() {
            const { data, error } = await supabase.auth.getSession();
            if (error)
                return null;
            return hydrateSession(data.session);
        },
        onAuthStateChange(callback) {
            const { data } = supabase.auth.onAuthStateChange((_event, session) => {
                void hydrateSession(session).then(callback);
            });
            return () => {
                data.subscription.unsubscribe();
            };
        },
        async signInWithPassword(email, password) {
            const { error } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password,
            });
            if (error) {
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_SIGN_IN_FAILED',
                };
            }
            return { ok: true, message: 'Signed in successfully.' };
        },
        async signUpWithPassword(email, password, metadata) {
            const normalizedEmail = email.trim();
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
            // Supabase returns a 200 response with empty identities when email enumeration protection is active.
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
            const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), targetRedirect ? { redirectTo: targetRedirect } : undefined);
            if (error) {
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
}
