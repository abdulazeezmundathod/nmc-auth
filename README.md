# NMC Authentication (@nmc/nmc-auth)

Package-ready authentication types, Supabase adapter, username utilities, React context provider, optional CSS theme variables (`./styles.css`), and optional React + TypeScript + Vite + Tailwind CSS UI components (`LoginForm`, `RegisterForm`, `ForgotPasswordForm`, `UpdatePasswordForm`, `PasswordInput`, `AuthProvider`, `useAuth`).

## Package Scope

- **Core & Adapter (`.` / `./adapters/supabase` / `./types` / `./utils/username`)**: Session mapping, `AuthAdapter` contract (including optional `refreshSession`, `signInWithIdentifier`, `updatePassword`, and `changeUsername`), `NmcAuthConfig`, TypeScript types, `createSupabaseAuthAdapter` (with `EMAIL_EXISTS`, `USERNAME_INVALID`, `USERNAME_TAKEN`, `USERNAME_LOCKED`, `USERNAME_CHANGE_FAILED`, and `AUTH_IDENTIFIER_UNSUPPORTED` error mapping, `try/catch` hook protection, fallback-safe `refreshSession`, plus optional `resolveProfileFallback`, `resolveEmailForUsername`, and `changeUsername` hooks), and username normalization/validation helpers (`normalizeUsername`, `stripLeadingAt`, `deriveUsernameFromEmail`, `validateUsernameFormat`).
- **Optional UI (`./ui` / `./styles.css`)**: `AuthProvider`, `useAuth` (including `signInWithIdentifier`, `changeUsername`, and `refreshSession`), `LoginForm` (email or username identifier login), `RegisterForm` (with confirm password and unmount-safe async handling), `ForgotPasswordForm`, `UpdatePasswordForm` (`change` and `recovery` modes with session-aware `onReturn` / `returnLabel` and unmount-safe async handling), `PasswordInput` (show/hide toggle), `validatePasswordInput`, and CSS-variable-backed base styles with `data-nmc-auth` hooks.
- **Not included in client bundle**: Database migrations, RLS policies, username registry/audit RPCs, account-enumeration/lock/rate-limit policies, and privileged server/Edge actions (such as user deletion or role assignment).

## Structure

```text
packages/nmc-auth/
├── dist/
│   └── styles.css
├── docs/
│   ├── recipes.md
│   └── usage.md
├── scripts/
│   └── run-tests.mjs
├── src/
│   ├── adapters/
│   │   ├── supabase.test.ts
│   │   └── supabase.ts
│   ├── ui/
│   │   ├── AuthProvider.tsx
│   │   ├── ForgotPasswordForm.tsx
│   │   ├── index.ts
│   │   ├── LoginForm.tsx
│   │   ├── PasswordInput.tsx
│   │   ├── passwordValidation.test.ts
│   │   ├── passwordValidation.ts
│   │   ├── RegisterForm.tsx
│   │   └── UpdatePasswordForm.tsx
│   ├── utils/
│   │   ├── username.test.ts
│   │   └── username.ts
│   ├── index.ts
│   ├── styles.css
│   └── types.ts
├── .editorconfig
├── .gitattributes
├── .gitignore
├── .prettierrc.json
├── CHANGELOG.md
├── package-lock.json
├── package.json
├── tsconfig.build.json
├── tsconfig.json
├── tsconfig.test.json
└── README.md

```

## Runtime & Tooling Requirements

- **Node.js**: `>=24.22.1` (NodeNext ESM)
- **npm**: `>=10.9.2`
- **TypeScript**: `~7.1.2` (aligned with `oxlint`, `oxlint-tsgolint`, and `prettier`)

## Installation

Install directly from GitHub:

```bash
npm install git+https://github.com/abdulazeezmundathod/nmc-auth.git

```

Or pin a tag/commit:

```bash
npm install git+https://github.com/abdulazeezmundathod/nmc-auth.git#v0.2.12

```

Or with a branch/tag in `package.json`:

```json
{
  "dependencies": {
    "@nmc/nmc-auth": "git+https://github.com/abdulazeezmundathod/nmc-auth.git#v0.2.12"
  }
}
```

### Peer Dependencies

- `@supabase/supabase-js`: `^2.120.1`
- `react`: `^19.3.1`
- `react-dom`: `^19.3.1`

## Subpath Exports

- `@nmc/nmc-auth` — Public exports (adapter, UI helpers, password validation, username utilities, TypeScript types)
- `@nmc/nmc-auth/ui` — `AuthProvider`, `useAuth`, `LoginForm`, `RegisterForm`, `ForgotPasswordForm`, `UpdatePasswordForm`, `PasswordInput`, `validatePasswordInput`
- `@nmc/nmc-auth/adapters/supabase` — `createSupabaseAuthAdapter`
- `@nmc/nmc-auth/types` — Auth TypeScript types and interfaces (`AuthErrorCode` including `USERNAME_CHANGE_FAILED`, `AuthReturnContext`, `AuthReturnState`, `AuthUser` with optional `pendingEmail`, `UsernameChangeInput`, `UsernameChangeResult`, etc.)
- `@nmc/nmc-auth/utils/username` — `deriveUsernameFromEmail`, `normalizeUsername`, `stripLeadingAt`, `validateUsernameFormat`, `RESERVED_USERNAMES`
- `@nmc/nmc-auth/styles.css` — Optional `@layer components` base styles with `--nmc-auth-*` CSS variables

## Documentation

- [Usage & Full Screen Reference](./docs/usage.md) — Complete `AuthProvider` and `AuthScreen` setup with `PASSWORD_RECOVERY` navigation, email-less account fallbacks, explicit `changeUsername` error mapping, and RPC hooks.
- [App Recipes & Patterns](./docs/recipes.md) — Task-focused snippets for identifier sign-in, profile hydration, atomic username changes, strict-by-default role guards (`strict = true`), password flows, and tab/focus sync.

## Quick Start

```tsx
import { useMemo, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import '@nmc/nmc-auth/styles.css';
import { AuthProvider, LoginForm, useAuth, type NmcAuthConfig } from '@nmc/nmc-auth/ui';
import { createSupabaseAuthAdapter } from '@nmc/nmc-auth/adapters/supabase';

const AUTH_CONFIG: NmcAuthConfig = {
  storageNamespace: 'nmc_app',
  features: {
    allowRegister: true,
    allowForgotPassword: true,
    requireUsername: false,
  },
};

function QuickLogin() {
  const { user, loading, signInWithIdentifier, signOut } = useAuth();
  const [signOutError, setSignOutError] = useState<string | null>(null);

  if (loading) {
    return <p role="status">Checking session...</p>;
  }

  if (user) {
    // Prefer displayName, then @username, and finally email or user ID.
    const label =
      user.displayName ??
      (user.username ? `@${user.username}` : (user.email ?? user.id));

    const handleSignOut = async () => {
      setSignOutError(null);
      const result = await signOut();
      if (!result.ok) {
        setSignOutError(result.message ?? 'Could not sign out.');
      }
    };

    return (
      <div>
        <p>Signed in as {label}</p>
        {user.pendingEmail && (
          <p role="status">Pending email verification: {user.pendingEmail}</p>
        )}
        <button type="button" onClick={() => void handleSignOut()}>
          Sign out
        </button>
        {signOutError && <p role="alert">{signOutError}</p>}
      </div>
    );
  }

  return (
    <LoginForm
      identifierLabel="Email or @username"
      identifierPlaceholder="name@example.com or @handle"
      onSubmit={async ({ identifier, password }) =>
        signInWithIdentifier(identifier, password)
      }
    />
  );
}

export function QuickApp() {
  const supabase: SupabaseClient = useMemo(
    () =>
      createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY
      ),
    []
  );

  const adapter = useMemo(
    () =>
      createSupabaseAuthAdapter(supabase, {
        resolveProfileFallback: async (userId) => {
          // Hydrate display_name, username, and fallback pending_email from app profiles.
          const { data, error } = await supabase
            .from('profiles')
            .select('display_name, username, pending_email')
            .eq('id', userId)
            .maybeSingle();
          return error ? null : data;
        },
        resolveEmailForUsername: async (username) => {
          // Delegate username-to-email resolution to an app-owned RPC.
          const { data, error } = await supabase.rpc('resolve_login_email', {
            p_username: username,
          });
          if (error || typeof data !== 'string') {
            return null;
          }
          const trimmed = data.trim();
          return trimmed.length > 0 ? trimmed : null;
        },
      }),
    [supabase]
  );

  return (
    <AuthProvider adapter={adapter} config={AUTH_CONFIG}>
      <QuickLogin />
    </AuthProvider>
  );
}
```

## Architecture Notes

- Built with `module: "NodeNext"`, `moduleResolution: "NodeNext"`, and `verbatimModuleSyntax: true` for Node ESM and bundler compatibility.
- Uses `oxlint` + `oxlint-tsgolint` for linting and `prettier` for formatting (avoiding `typescript-eslint` peer dependency conflicts).
- Compiled `dist/` artifacts (JS, `.d.ts`, source maps, and `styles.css`) are tracked in Git so consumers can install without running a `prepare` rebuild script.
- Single source of truth for auth feature flags lives in `NmcAuthConfig.features`.
- Database schemas, RLS policies, username registry/audit RPCs, account-enumeration/lock/rate-limit policies, and privileged server/Edge actions remain outside the client package.

## Build, Typecheck, Lint & Tests

```bash
npm run check
npm run trun

```
