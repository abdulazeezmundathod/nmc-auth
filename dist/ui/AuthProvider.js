import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useContext, useEffect, useMemo, useState, } from 'react';
const AuthContext = createContext(null);
export function AuthProvider({ adapter, config, children }) {
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let active = true;
        setLoading(true);
        adapter
            .getSession()
            .then((initialSession) => {
            if (active) {
                setSession(initialSession);
                setLoading(false);
            }
        })
            .catch(() => {
            if (active)
                setLoading(false);
        });
        const unsubscribe = adapter.onAuthStateChange((nextSession) => {
            if (active) {
                setSession(nextSession);
                setLoading(false);
            }
        });
        return () => {
            active = false;
            unsubscribe?.();
        };
    }, [adapter]);
    const value = useMemo(() => ({
        session,
        user: session?.user ?? null,
        loading,
        config,
        signIn: (email, password) => adapter.signInWithPassword(email, password),
        signUp: (email, password, metadata) => adapter.signUpWithPassword(email, password, metadata),
        resetPassword: (email, redirectTo) => adapter.resetPasswordForEmail(email, redirectTo ?? config.passwordResetRedirectTo),
        signOut: () => adapter.signOut(),
    }), [adapter, config, loading, session]);
    return _jsx(AuthContext.Provider, { value: value, children: children });
}
export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth() must be used inside <AuthProvider>.');
    }
    return context;
}
