# Usage Guide (@nmc/nmc-auth)

Complete integration guide for wiring `createSupabaseAuthAdapter`, `AuthProvider`, `AuthScreen`, the `v0.3.x` account lifecycle forms (`ChangeEmailForm`, `ClaimAccountForm`, optional guest login), and encrypted backups (`@nmc/nmc-auth/backup`) in a React + Vite + Supabase application.

## Adapter & Provider Setup

Supply app-owned hooks so the library stays decoupled from database schemas and RPC implementations:

- `resolveProfileFallback`: Hydrates `display_name`, `username`, and fallback `pending_email` from `public.profiles` (while keeping `rawSession.user.new_email` authoritative).
- `resolveEmailForUsername`: Resolves a normalized handle to a verified email via a server/RPC lookup.
- `changeUsername`: Executes atomic username updates, lock checks, cooldowns (`USERNAME_COOLDOWN`), and audit logging.
- Optional adapter methods in `v0.3.1+`: `signInAnonymously`, `claimAccount`, `changeEmail`, and `refreshSession`.

## Encrypted Backup & Restore (`@nmc/nmc-auth/backup`)

For client-side `.json` export/import using Web Crypto (PBKDF2-SHA256 + AES-GCM AEAD) and snapshot rollback:

```ts
import { encryptBackupPayload, restoreBackupEnvelope } from '@nmc/nmc-auth/backup';

const envelope = await encryptBackupPayload({
  appNamespace: 'nmc_app',
  passphrase: userPassphrase,
  payload: { items: [] },
  metadata: { itemCount: 0, payloadVersion: 1 },
});

const restored = await restoreBackupEnvelope({
  rawInput: JSON.stringify(envelope),
  passphrase: userPassphrase,
  mode: 'replace',
  appNamespace: 'nmc_app',
  expectedPayloadVersion: 1,
  createSafetySnapshot: () => ({ items: [] }),
  applyPayload: async (payload) => {
    const record = payload as { items?: unknown[] };
    return Array.isArray(record.items) ? record.items.length : 0;
  },
  rollbackSafetySnapshot: async () => {
    // Restore previous app state on failure.
  },
});
```

## Full `AuthScreen` Example

```tsx
import { useEffect, useMemo, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import '@nmc/nmc-auth/styles.css';
import {
  AuthProvider,
  ChangeEmailForm,
  ClaimAccountForm,
  ForgotPasswordForm,
  LoginForm,
  RegisterForm,
  UpdatePasswordForm,
  useAuth,
  validateUsernameFormat,
  type AuthAdapter,
  type AuthReturnState,
  type AuthViewMode,
  type NmcAuthConfig,
  type UsernameAvailabilityResult,
} from '@nmc/nmc-auth/ui';
import { createSupabaseAuthAdapter } from '@nmc/nmc-auth/adapters/supabase';

const AUTH_CONFIG: NmcAuthConfig = {
  storageNamespace: 'nmc_app',
  roles: ['user', 'editor', 'admin'],
  features: {
    allowRegister: true,
    allowForgotPassword: true,
    requireUsername: false,
  },
};

function createSupabaseBrowserClient(): SupabaseClient {
  return createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY
  );
}

function isUsernameAvailabilityResult(
  value: unknown
): value is UsernameAvailabilityResult {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.available === 'boolean' &&
    typeof record.normalized === 'string' &&
    (record.suggestions === undefined || Array.isArray(record.suggestions))
  );
}

interface AuthScreenProps {
  adapter: AuthAdapter;
  supabase: SupabaseClient;
}

function AuthScreen({ adapter, supabase }: AuthScreenProps) {
  const {
    user,
    session,
    loading,
    signInWithIdentifier,
    signInAnonymously,
    claimAccount,
    changeEmail,
    signUp,
    resetPassword,
    changeUsername,
    refreshSession,
    signOut,
  } = useAuth();

  const [view, setView] = useState<AuthViewMode>('login');
  // Track authenticated sub-views separately so signed-in users can open recovery, email change, or claim flows.
  const [authenticatedView, setAuthenticatedView] = useState<
    'account' | 'forgot-password' | 'change-email' | 'claim-account'
  >('account');
  // Track explicit recovery mode entered via a Supabase PASSWORD_RECOVERY link.
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [nextUsername, setNextUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<string | null>(null);
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveryMode(true);
        setAuthenticatedView('account');
        setView('update-password');
        setUsernameStatus(null);
        setSignOutError(null);
      } else if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') {
        setIsRecoveryMode(false);
        setAuthenticatedView('account');
        setUsernameStatus(null);
        setSignOutError(null);
        if (event === 'SIGNED_OUT') {
          setView('login');
        }
      }
    });

    return () => {
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  // Keep return navigation SSOT-driven via AuthReturnState without hardcoding app routes.
  const handleReturn = ({ isAuthenticated }: AuthReturnState) => {
    setIsRecoveryMode(false);
    setAuthenticatedView('account');
    setUsernameStatus(null);
    setSignOutError(null);
    if (!isAuthenticated) {
      setView('login');
    }
  };

  if (loading) {
    return <p role="status">Checking session...</p>;
  }

  // Show the recovery form first when the user arrived from a PASSWORD_RECOVERY link.
  if (isRecoveryMode) {
    return (
      <UpdatePasswordForm
        mode="recovery"
        returnLabel={session ? 'Back to account' : 'Back to sign in'}
        onReturn={handleReturn}
        onSubmit={async ({ newPassword }) => {
          if (!adapter.updatePassword) {
            return {
              ok: false,
              message: 'Password updates are not supported.',
            };
          }
          const result = await adapter.updatePassword(newPassword);
          if (result.ok) {
            setIsRecoveryMode(false);
            setAuthenticatedView('account');
            setView('login');
            await refreshSession();
          }
          return result;
        }}
      />
    );
  }

  if (user && session) {
    // Prioritize displayName so @username updates still surface cleanly in the UI.
    const label =
      user.displayName ??
      (user.username ? `@${user.username}` : (user.email ?? user.id));

    if (authenticatedView === 'forgot-password') {
      return (
        <div>
          <p>Signed in as {label}</p>
          <ForgotPasswordForm
            defaultEmail={user.email ?? undefined}
            returnLabel="Back to account"
            onSubmit={async ({ email }) => resetPassword(email)}
            onReturn={handleReturn}
          />
        </div>
      );
    }

    if (authenticatedView === 'change-email') {
      return (
        <div>
          <p>Signed in as {label}</p>
          <ChangeEmailForm
            currentEmail={user.email}
            pendingEmail={user.pendingEmail}
            onSubmit={async (values) => changeEmail(values)}
            onCancel={() => setAuthenticatedView('account')}
          />
        </div>
      );
    }

    if (authenticatedView === 'claim-account') {
      return (
        <div>
          <p>Guest session: {label}</p>
          <ClaimAccountForm
            requireUsername={AUTH_CONFIG.features.requireUsername}
            onSubmit={async (values) => claimAccount(values)}
            onSwitchToLogin={() => {
              setAuthenticatedView('account');
              setView('login');
            }}
          />
        </div>
      );
    }

    const handleSignOut = async () => {
      setSignOutError(null);
      const result = await signOut();
      if (!result.ok) {
        setSignOutError(result.message ?? 'Could not sign out.');
      }
    };

    const handleUsernameChange = async () => {
      setUsernameStatus(null);
      // Run format/reserved checks client-side; atomic RPC enforces uniqueness, cooldowns, and locks.
      const validation = validateUsernameFormat(nextUsername);
      if (!validation.ok) {
        setUsernameStatus(validation.message ?? 'Enter a valid username.');
        return;
      }

      setIsUpdatingUsername(true);
      try {
        const result = await changeUsername({
          userId: user.id,
          newUsername: validation.normalized,
        });
        if (!result.ok) {
          switch (result.errorCode) {
            case 'AUTH_IDENTIFIER_UNSUPPORTED':
              setUsernameStatus('Username changes are not supported by this app.');
              break;
            case 'USERNAME_COOLDOWN':
              setUsernameStatus(
                'Username was changed recently. Please wait before trying again.'
              );
              break;
            case 'USERNAME_LOCKED':
              setUsernameStatus('This username is locked and cannot be reused.');
              break;
            case 'USERNAME_TAKEN':
              setUsernameStatus(
                'That username is already taken. Please choose another.'
              );
              break;
            case 'USERNAME_INVALID':
              setUsernameStatus('Username does not meet formatting rules.');
              break;
            default:
              setUsernameStatus(result.message ?? 'Could not update username.');
          }
          return;
        }
        setNextUsername('');
        setUsernameStatus(
          result.username
            ? `Username updated to @${result.username}.`
            : 'Username updated.'
        );
      } finally {
        setIsUpdatingUsername(false);
      }
    };

    return (
      <div>
        <p>Signed in as {label}</p>
        {user.isAnonymous && (
          <div>
            <p role="status">Using a guest session.</p>
            <button type="button" onClick={() => setAuthenticatedView('claim-account')}>
              Claim account
            </button>
          </div>
        )}
        {user.pendingEmail && (
          <p role="status">Pending email verification: {user.pendingEmail}</p>
        )}
        <button type="button" onClick={() => setAuthenticatedView('change-email')}>
          Change email
        </button>
        <button type="button" onClick={() => void handleSignOut()}>
          Sign out
        </button>
        {signOutError && <p role="alert">{signOutError}</p>}

        <div>
          <label htmlFor="nmc-next-username">Change username</label>
          <input
            id="nmc-next-username"
            type="text"
            value={nextUsername}
            onChange={(e) => {
              setNextUsername(e.target.value);
              if (usernameStatus) setUsernameStatus(null);
            }}
            placeholder="new_username"
          />
          <button
            type="button"
            disabled={isUpdatingUsername}
            onClick={() => void handleUsernameChange()}
          >
            {isUpdatingUsername ? 'Updating...' : 'Update username'}
          </button>
          {usernameStatus && <p role="status">{usernameStatus}</p>}
        </div>

        {user.email ? (
          <UpdatePasswordForm
            mode="change"
            requireCurrentPassword={true}
            returnLabel="Back to account"
            onForgotPassword={
              AUTH_CONFIG.features.allowForgotPassword
                ? () => setAuthenticatedView('forgot-password')
                : undefined
            }
            onReturn={handleReturn}
            onSubmit={async ({ currentPassword, newPassword }) => {
              if (!user.email || !currentPassword) {
                return { ok: false, message: 'Current password is required.' };
              }
              // Re-authenticate intentionally before updating password; keep error copy generic
              // to avoid exposing provider or rate-limit details.
              const verified = await signInWithIdentifier(user.email, currentPassword);
              if (!verified.ok) {
                return {
                  ok: false,
                  message: verified.message ?? 'Current password is incorrect.',
                };
              }
              if (!adapter.updatePassword) {
                return { ok: false, message: 'Password updates are not supported.' };
              }
              const updated = await adapter.updatePassword(newPassword);
              if (updated.ok) {
                await refreshSession();
              }
              return updated;
            }}
          />
        ) : (
          <p>
            Password change requires an email address on your account.
            {AUTH_CONFIG.features.allowForgotPassword && (
              <>
                {' '}
                Use{' '}
                <button
                  type="button"
                  onClick={() => setAuthenticatedView('forgot-password')}
                >
                  Forgot password?
                </button>{' '}
                to request recovery options.
              </>
            )}
          </p>
        )}
      </div>
    );
  }

  if (view === 'register' && AUTH_CONFIG.features.allowRegister) {
    return (
      <RegisterForm
        autoDeriveUsernameFromEmail={true}
        requireUsername={AUTH_CONFIG.features.requireUsername}
        showConfirmPassword={true}
        usernameCheckDebounceMs={400}
        onCheckUsername={async (username): Promise<UsernameAvailabilityResult> => {
          const { data, error } = await supabase.rpc('check_username_availability', {
            p_username: username,
          });
          if (error || !isUsernameAvailabilityResult(data)) {
            if (import.meta.env.DEV) {
              console.error('check_username_availability failed', { error, data });
            }
            return {
              available: false,
              normalized: username,
              reason: 'unavailable',
              message:
                'Could not verify username right now. Please try again in a moment.',
              suggestions: [],
            };
          }
          return data;
        }}
        onSubmit={async ({ displayName, username, email, password }) =>
          signUp(email, password, {
            display_name: displayName,
            ...(username ? { username } : {}),
          })
        }
        onSwitchToLogin={() => setView('login')}
      />
    );
  }

  if (view === 'forgot-password' && AUTH_CONFIG.features.allowForgotPassword) {
    return (
      <ForgotPasswordForm
        returnLabel="Back to sign in"
        onSubmit={async ({ email }) => resetPassword(email)}
        onReturn={handleReturn}
      />
    );
  }

  if (view === 'update-password') {
    return (
      <UpdatePasswordForm
        mode="recovery"
        returnLabel="Back to sign in"
        onReturn={handleReturn}
        onSubmit={async ({ newPassword }) => {
          if (!adapter.updatePassword) {
            return {
              ok: false,
              message: 'Password updates are not supported.',
            };
          }
          const result = await adapter.updatePassword(newPassword);
          if (result.ok) {
            setView('login');
            await refreshSession();
          }
          return result;
        }}
      />
    );
  }

  return (
    <LoginForm
      identifierLabel="Email or @username"
      identifierPlaceholder="name@example.com or @handle"
      onSubmit={async ({ identifier, password }) =>
        signInWithIdentifier(identifier, password)
      }
      onContinueAsGuest={async () => signInAnonymously()}
      guestLabel="Continue as guest"
      onSwitchToRegister={
        AUTH_CONFIG.features.allowRegister ? () => setView('register') : undefined
      }
      onSwitchToForgotPassword={
        AUTH_CONFIG.features.allowForgotPassword
          ? () => setView('forgot-password')
          : undefined
      }
    />
  );
}

export function App() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const adapter = useMemo(
    () =>
      createSupabaseAuthAdapter(supabase, {
        resolveProfileFallback: async (userId) => {
          const { data, error } = await supabase
            .from('profiles')
            .select('display_name, username, pending_email')
            .eq('id', userId)
            .maybeSingle();
          if (error) {
            return null;
          }
          return data;
        },
        // App-owned RPC joining normalized username against verified auth.users email.
        resolveEmailForUsername: async (username) => {
          const { data, error } = await supabase.rpc('resolve_login_email', {
            p_username: username,
          });
          if (error || typeof data !== 'string') {
            return null;
          }
          const trimmed = data.trim();
          return trimmed.length > 0 ? trimmed : null;
        },
        // App-owned atomic RPC handling registry sync, lock/cooldown policy, and audit log.
        changeUsername: async ({ userId, newUsername }) => {
          const { error } = await supabase.rpc('change_username_atomic', {
            p_user_id: userId,
            p_new_username: newUsername,
          });
          if (error) {
            const code = (error.code ?? '').toUpperCase();
            const mappedCode =
              code === 'USERNAME_LOCKED' ||
              code === 'USERNAME_COOLDOWN' ||
              code === 'USERNAME_TAKEN' ||
              code === 'USERNAME_INVALID'
                ? code
                : 'USERNAME_CHANGE_FAILED';
            return {
              ok: false,
              message: error.message,
              errorCode: mappedCode,
            };
          }
          return { ok: true, username: newUsername };
        },
      }),
    [supabase]
  );

  return (
    <AuthProvider adapter={adapter} config={AUTH_CONFIG}>
      <AuthScreen adapter={adapter} supabase={supabase} />
    </AuthProvider>
  );
}
```
