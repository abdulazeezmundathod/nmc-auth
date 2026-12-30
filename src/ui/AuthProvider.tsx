import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AnonymousSignInOptions,
  AuthActionResult,
  AuthProviderProps,
  AuthSession,
  AuthSignUpMetadata,
  AuthUser,
  ChangeEmailInput,
  ChangeEmailResult,
  ClaimAccountInput,
  ClaimAccountResult,
  NmcAuthConfig,
  UsernameChangeInput,
  UsernameChangeResult,
} from '../types.js';
import { normalizeUsername, stripLeadingAt } from '../utils/username.js';

export interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  loading: boolean;
  config: NmcAuthConfig;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signInWithIdentifier: (
    identifier: string,
    password: string
  ) => Promise<AuthActionResult>;
  signInAnonymously: (options?: AnonymousSignInOptions) => Promise<AuthActionResult>;
  claimAccount: (input: ClaimAccountInput) => Promise<ClaimAccountResult>;
  changeEmail: (input: ChangeEmailInput) => Promise<ChangeEmailResult>;
  signUp: (
    email: string,
    password: string,
    metadata?: AuthSignUpMetadata
  ) => Promise<AuthActionResult>;
  resetPassword: (email: string, redirectTo?: string) => Promise<AuthActionResult>;
  changeUsername: (input: UsernameChangeInput) => Promise<UsernameChangeResult>;
  refreshSession: () => Promise<AuthSession | null>;
  signOut: () => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mergeUserFields(prevUser: AuthUser | null, nextUser: AuthUser): AuthUser {
  if (!prevUser || prevUser.id !== nextUser.id) {
    return nextUser;
  }

  return {
    ...nextUser,
    displayName: nextUser.displayName ?? prevUser.displayName ?? null,
    username: nextUser.username ?? prevUser.username ?? null,
    pendingEmail: nextUser.pendingEmail ?? prevUser.pendingEmail ?? null,
    isAnonymous: nextUser.isAnonymous ?? prevUser.isAnonymous,
  };
}

export function AuthProvider({ adapter, config, children }: AuthProviderProps) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshSequenceRef = useRef(0);

  const refreshSession = useCallback(async (): Promise<AuthSession | null> => {
    const requestId = ++refreshSequenceRef.current;

    const nextSession = adapter.refreshSession
      ? await adapter.refreshSession()
      : await adapter.getSession();

    if (requestId !== refreshSequenceRef.current) {
      return nextSession;
    }

    setSession((prev) => {
      if (!nextSession) return null;

      const mergedUser = mergeUserFields(prev?.user ?? null, nextSession.user);

      return {
        ...nextSession,
        user:
          prev &&
          prev.accessToken === nextSession.accessToken &&
          prev.user.username === mergedUser.username &&
          prev.user.displayName === mergedUser.displayName &&
          prev.user.email === mergedUser.email &&
          prev.user.pendingEmail === mergedUser.pendingEmail &&
          prev.user.isAnonymous === mergedUser.isAnonymous
            ? { ...mergedUser }
            : mergedUser,
      };
    });

    return nextSession;
  }, [adapter]);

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
      if (!active) return;
      refreshSequenceRef.current += 1;

      setSession((prev) => {
        if (!nextSession) return null;
        return {
          ...nextSession,
          user: mergeUserFields(prev?.user ?? null, nextSession.user),
        };
      });
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [adapter]);

  const signIn = useCallback(
    (email: string, password: string) => adapter.signInWithPassword(email, password),
    [adapter]
  );

  const signInWithIdentifier = useCallback(
    (identifier: string, password: string) =>
      adapter.signInWithIdentifier
        ? adapter.signInWithIdentifier(identifier, password)
        : adapter.signInWithPassword(identifier, password),
    [adapter]
  );

  const signInAnonymously = useCallback(
    async (options?: AnonymousSignInOptions): Promise<AuthActionResult> => {
      if (!adapter.signInAnonymously) {
        return {
          ok: false,
          message: 'Anonymous sign-in is not supported by this adapter.',
          errorCode: 'AUTH_IDENTIFIER_UNSUPPORTED',
        };
      }

      const result = await adapter.signInAnonymously(options);
      if (result.ok) {
        try {
          await refreshSession();
        } catch {
          // Listener hydration will sync the session when available.
        }
      }
      return result;
    },
    [adapter, refreshSession]
  );

  const claimAccount = useCallback(
    async (input: ClaimAccountInput): Promise<ClaimAccountResult> => {
      if (!adapter.claimAccount) {
        return {
          ok: false,
          message: 'Account claiming is not supported by this adapter.',
          errorCode: 'AUTH_IDENTIFIER_UNSUPPORTED',
        };
      }

      const result = await adapter.claimAccount(input);
      if (result.ok) {
        try {
          await refreshSession();
        } catch {
          // Listener hydration will sync the claimed session when available.
        }
      }
      return result;
    },
    [adapter, refreshSession]
  );

  const changeEmail = useCallback(
    async (input: ChangeEmailInput): Promise<ChangeEmailResult> => {
      if (!adapter.changeEmail) {
        return {
          ok: false,
          message: 'Email changes are not supported by this adapter.',
          errorCode: 'AUTH_IDENTIFIER_UNSUPPORTED',
        };
      }

      const result = await adapter.changeEmail(input);
      if (result.ok) {
        const nextPendingEmail =
          result.pendingEmail !== undefined
            ? result.pendingEmail
            : input.newEmail.trim().toLowerCase();

        setSession((prev) =>
          prev
            ? {
                ...prev,
                user: {
                  ...prev.user,
                  pendingEmail: nextPendingEmail,
                },
              }
            : prev
        );

        try {
          await refreshSession();
        } catch {
          // Keep optimistic pendingEmail when background hydration fails.
        }
      }
      return result;
    },
    [adapter, refreshSession]
  );

  const signUp = useCallback(
    (email: string, password: string, metadata?: AuthSignUpMetadata) =>
      adapter.signUpWithPassword(email, password, metadata),
    [adapter]
  );

  const resetPassword = useCallback(
    (email: string, redirectTo?: string) =>
      adapter.resetPasswordForEmail(
        email,
        redirectTo ?? config.passwordResetRedirectTo
      ),
    [adapter, config.passwordResetRedirectTo]
  );

  const changeUsername = useCallback(
    async (input: UsernameChangeInput): Promise<UsernameChangeResult> => {
      if (!adapter.changeUsername) {
        return {
          ok: false,
          message: 'Username changes are not supported by this adapter.',
          errorCode: 'AUTH_IDENTIFIER_UNSUPPORTED',
        };
      }

      const result = await adapter.changeUsername(input);
      if (result.ok) {
        const normalizedNext =
          result.username ??
          (normalizeUsername(stripLeadingAt(input.newUsername)) || null);

        setSession((prev) =>
          prev
            ? {
                ...prev,
                user: {
                  ...prev.user,
                  username: normalizedNext,
                },
              }
            : prev
        );

        try {
          await refreshSession();
        } catch {
          // Keep optimistic username when background session hydration fails.
        }
      }
      return result;
    },
    [adapter, refreshSession]
  );

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    const result = await adapter.signOut();
    if (result.ok) {
      refreshSequenceRef.current += 1;
      setSession(null);
    }
    return result;
  }, [adapter]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      config,
      signIn,
      signInWithIdentifier,
      signInAnonymously,
      claimAccount,
      changeEmail,
      signUp,
      resetPassword,
      changeUsername,
      refreshSession,
      signOut,
    }),
    [
      session,
      loading,
      config,
      signIn,
      signInWithIdentifier,
      signInAnonymously,
      claimAccount,
      changeEmail,
      signUp,
      resetPassword,
      changeUsername,
      refreshSession,
      signOut,
    ]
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
