# App Recipes & Patterns (@nmc/nmc-auth)

Practical, copy-pasteable recipes for common application workflows built on top of `@nmc/nmc-auth` (`v0.3.x`).

## 1. Email or `@username` Sign-In & Optional Guest Access

`LoginForm` submits `{ identifier, password }`. Passing it into `signInWithIdentifier` automatically handles email inputs directly and routes handles through `resolveEmailForUsername` with enumeration-safe masking. Guest access remains optional via `onContinueAsGuest`.

```tsx
import { LoginForm, useAuth } from '@nmc/nmc-auth/ui';

export function IdentifierLoginCard() {
  const { signInWithIdentifier, signInAnonymously } = useAuth();

  return (
    <LoginForm
      identifierLabel="Email or @username"
      identifierPlaceholder="name@example.com or @handle"
      onSubmit={async ({ identifier, password }) =>
        signInWithIdentifier(identifier, password)
      }
      // Keep guest sign-in optional so non-guest apps do not render it.
      onContinueAsGuest={async () => signInAnonymously()}
      guestLabel="Continue as guest"
    />
  );
}
```

## 2. Claiming a Guest Account (`ClaimAccountForm`)

Use `ClaimAccountForm` when `user?.isAnonymous` is true so users can attach an email, password, and optional profile metadata without losing their local session. Handle `CLAIM_CONFLICT` by guiding them to sign in to the existing account.

```tsx
import { ClaimAccountForm, useAuth } from '@nmc/nmc-auth/ui';

export function ClaimGuestAccountCard({
  onSwitchToLogin,
}: {
  onSwitchToLogin?: () => void;
}) {
  const { user, claimAccount } = useAuth();

  if (!user?.isAnonymous) return null;

  return (
    <ClaimAccountForm
      onSubmit={async (values) => claimAccount(values)}
      onSwitchToLogin={onSwitchToLogin}
    />
  );
}
```

## 3. Atomic Username Change & Error Code Mapping

Validate format client-side first, then invoke `changeUsername` so the backend RPC enforces uniqueness, locks, cooldowns (`USERNAME_COOLDOWN`), and audit logs. Only clear the input after a confirmed success response.

```tsx
import { useState, type FormEvent } from 'react';
import { useAuth, validateUsernameFormat } from '@nmc/nmc-auth/ui';

export function UsernameSettingsForm() {
  const { user, changeUsername, refreshSession } = useAuth();
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!user) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const check = validateUsernameFormat(input);
    if (!check.ok) {
      setFeedback(check.message ?? 'Invalid username format.');
      return;
    }

    const result = await changeUsername({
      userId: user.id,
      newUsername: check.normalized,
    });

    if (!result.ok) {
      switch (result.errorCode) {
        case 'AUTH_IDENTIFIER_UNSUPPORTED':
          setFeedback('Username changes are disabled for this client.');
          break;
        case 'USERNAME_COOLDOWN':
          setFeedback(
            'Username was changed recently. Please wait before trying again.'
          );
          break;
        case 'USERNAME_LOCKED':
          setFeedback('This username is locked and cannot be reassigned.');
          break;
        case 'USERNAME_TAKEN':
          setFeedback('That username is already taken. Please choose another.');
          break;
        case 'USERNAME_INVALID':
          setFeedback('Username does not meet formatting rules.');
          break;
        default:
          setFeedback(result.message ?? 'Could not update username.');
      }
      return;
    }

    await refreshSession();
    setInput('');
    setFeedback(`Saved @${result.username ?? check.normalized}.`);
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="new_username"
      />
      <button type="submit">Save username</button>
      {feedback && <p role="status">{feedback}</p>}
    </form>
  );
}
```

## 4. Protected Routes & Role-Based UI

Use `loading`, `session`, and `user.role` as the single source of truth for route guards. When enforcing strict RBAC, require an explicit role match rather than allowing missing roles.

```tsx
import type { ReactNode } from 'react';
import { useAuth } from '@nmc/nmc-auth/ui';

export function RoleGate({
  allowedRoles,
  strict = true,
  fallback = null,
  children,
}: {
  allowedRoles: string[];
  strict?: boolean;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { loading, session, user } = useAuth();

  if (loading) return <p>Loading session...</p>;
  if (!session || !user) return <>{fallback}</>;
  if (!user.role) {
    return strict ? <>{fallback}</> : <>{children}</>;
  }
  if (!allowedRoles.includes(user.role)) return <>{fallback}</>;

  return <>{children}</>;
}
```

## 5. Cross-Tab Focus & Visibility Session Sync

When profiles or email verification states change in another tab or SQL session, trigger a throttled `refreshSession()` when online and visible.

```tsx
import { useEffect, useRef } from 'react';
import { useAuth } from '@nmc/nmc-auth/ui';

export function useSessionSyncOnFocus(cooldownMs = 5000) {
  const { session, refreshSession } = useAuth();
  const lastSyncRef = useRef(0);

  useEffect(() => {
    if (!session) return;

    const sync = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSyncRef.current < cooldownMs) return;
      lastSyncRef.current = now;
      void refreshSession();
    };

    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [session, refreshSession, cooldownMs]);
}
```

## 6. Pending Email Verification Banner & `ChangeEmailForm`

Surface `user.pendingEmail` while Supabase awaits confirmation on a requested email change, and pair it with `ChangeEmailForm`.

```tsx
import { ChangeEmailForm, useAuth } from '@nmc/nmc-auth/ui';

export function PendingEmailNotice() {
  const { user } = useAuth();
  if (!user?.pendingEmail) return null;

  return (
    <p role="status">
      Confirm your inbox to complete the email change to {user.pendingEmail}.
    </p>
  );
}

export function EmailChangeSection() {
  const { user, changeEmail } = useAuth();
  if (!user) return null;

  return (
    <ChangeEmailForm
      currentEmail={user.email}
      pendingEmail={user.pendingEmail}
      onSubmit={async (values) => changeEmail(values)}
    />
  );
}
```

## 7. Encrypted Backup & Restore with Snapshot Rollback (`@nmc/nmc-auth/backup`)

Encrypt user state before writing a `.json` backup, and restore through `restoreBackupEnvelope` so failed writes roll back a safety snapshot.

```tsx
import { encryptBackupPayload, restoreBackupEnvelope } from '@nmc/nmc-auth/backup';

export async function exportEncryptedBackup(
  appNamespace: string,
  passphrase: string,
  payload: unknown
): Promise<string> {
  const envelope = await encryptBackupPayload({
    appNamespace,
    passphrase,
    payload,
  });
  return JSON.stringify(envelope, null, 2);
}

export async function importEncryptedBackup<TState>(params: {
  appNamespace: string;
  passphrase: string;
  rawJson: string;
  readState: () => Promise<TState>;
  writeState: (next: TState) => Promise<void>;
}) {
  return restoreBackupEnvelope<TState, TState>({
    rawInput: params.rawJson,
    passphrase: params.passphrase,
    mode: 'replace',
    appNamespace: params.appNamespace,
    createSafetySnapshot: params.readState,
    applyPayload: async (payload) => {
      await params.writeState(payload);
    },
    rollbackSafetySnapshot: async (snapshot) => {
      try {
        await params.writeState(snapshot);
      } catch (rollbackError) {
        console.error('Failed to roll back backup snapshot:', rollbackError);
      }
    },
  });
}
```

## 8. Sign-Out Error Handling

Check `{ ok, message }` from `signOut()` so failed sign-outs surface feedback instead of failing silently.

```tsx
import { useState } from 'react';
import { useAuth } from '@nmc/nmc-auth/ui';

export function SignOutButton() {
  const { signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    const result = await signOut();
    if (!result.ok) {
      setError(result.message ?? 'Could not sign out.');
    }
  }

  return (
    <div>
      <button type="button" onClick={() => void handleClick()}>
        Sign out
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
```
