function mapSession(rawSession) {
    if (!rawSession)
        return null;
    const roleFromApp = typeof rawSession.user.app_metadata?.role === 'string'
        ? rawSession.user.app_metadata.role
        : undefined;
    const displayName = typeof rawSession.user.user_metadata?.display_name === 'string'
        ? rawSession.user.user_metadata.display_name
        : undefined;
    return {
        accessToken: rawSession.access_token,
        refreshToken: rawSession.refresh_token,
        expiresAt: rawSession.expires_at,
        user: {
            id: rawSession.user.id,
            email: rawSession.user.email ?? null,
            role: roleFromApp,
            displayName,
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
        async signOut() {
            return { ok: true, message: 'Signed out.' };
        },
    };
}
export function createSupabaseAuthAdapter(supabase, defaultRedirectTo) {
    if (!supabase) {
        return createUnconfiguredAuthAdapter();
    }
    return {
        async getSession() {
            const { data, error } = await supabase.auth.getSession();
            if (error)
                return null;
            return mapSession(data.session);
        },
        onAuthStateChange(callback) {
            const { data } = supabase.auth.onAuthStateChange((_event, session) => {
                callback(mapSession(session));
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
            const { error } = await supabase.auth.signUp({
                email: email.trim(),
                password,
                options: metadata ? { data: metadata } : undefined,
            });
            if (error) {
                return {
                    ok: false,
                    message: error.message,
                    errorCode: error.code ?? 'AUTH_SIGN_UP_FAILED',
                };
            }
            return {
                ok: true,
                message: 'Registration complete. Check your inbox to verify your email.',
            };
        },
        async resetPasswordForEmail(email, redirectTo) {
            const targetRedirect = redirectTo ?? defaultRedirectTo;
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
