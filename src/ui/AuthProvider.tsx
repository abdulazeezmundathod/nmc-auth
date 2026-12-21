import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  AuthActionResult,
  AuthProviderProps,
  AuthSession,
  AuthUser,
  NmcAuthConfig,
} from '../types.js';

export interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  loading: boolean;
  config: NmcAuthConfig;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (
    email: string,
    password: string,
    metadata?: Record<string, unknown>
  ) => Promise<AuthActionResult>;
  resetPassword: (email: string, redirectTo?: string) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ adapter, config, children }: AuthProviderProps) {
  const [session, setSession] = useState<AuthSession | null>(null);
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
        if (active) setLoading(false);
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

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      config,
      signIn: (email, password) => adapter.signInWithPassword(email, password),
      signUp: (email, password, metadata) =>
        adapter.signUpWithPassword(email, password, metadata),
      resetPassword: (email, redirectTo) =>
        adapter.resetPasswordForEmail(
          email,
          redirectTo ?? config.passwordResetRedirectTo
        ),
      signOut: () => adapter.signOut(),
    }),
    [adapter, config, loading, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth() must be used inside <AuthProvider>.');
  }
  return context;
}