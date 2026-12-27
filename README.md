# NMC Authentication (@nmc/nmc-auth)

Package-ready authentication types, Supabase adapter, username utilities, React context provider, optional CSS theme variables (`./styles.css`), and optional React + TypeScript + Vite + Tailwind CSS UI components (`LoginForm`, `RegisterForm`, `ForgotPasswordForm`, `UpdatePasswordForm`, `PasswordInput`, `AuthProvider`, `useAuth`).

## Package Scope

- **Core & Adapter (`.` / `./adapters/supabase` / `./types` / `./utils/username`)**: Session mapping, `AuthAdapter` contract (including optional `updatePassword`), `NmcAuthConfig`, TypeScript types, `createSupabaseAuthAdapter` (with `EMAIL_EXISTS`, `USERNAME_TAKEN`, and `USERNAME_LOCKED` error mapping, plus optional `resolveProfileFallback`), and username normalization/validation helpers.
- **Optional UI (`./ui` / `./styles.css`)**: `AuthProvider`, `useAuth`, `LoginForm`, `RegisterForm` (with confirm password), `ForgotPasswordForm`, `UpdatePasswordForm` (`change` and `recovery` modes), `PasswordInput` (show/hide toggle), `validatePasswordInput`, and CSS-variable-backed base styles with `data-nmc-auth` hooks.
- **Not included in client bundle**: Database migrations, RLS policies, username registry/audit RPCs, and privileged server/Edge actions (such as user deletion or role assignment).

## Structure

```text
packages/nmc-auth/
├── dist/
│   └── styles.css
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
npm install git+https://github.com/abdulazeezmundathod/nmc-auth.git#v0.2.9

```

Or with a branch/tag in `package.json`:

```json
{
  "dependencies": {
    "@nmc/nmc-auth": "git+https://github.com/abdulazeezmundathod/nmc-auth.git#v0.2.9"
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
- `@nmc/nmc-auth/types` — Auth TypeScript types and interfaces
- `@nmc/nmc-auth/utils/username` — `deriveUsernameFromEmail`, `normalizeUsername`, `validateUsernameFormat`, `RESERVED_USERNAMES`
- `@nmc/nmc-auth/styles.css` — Optional `@layer components` base styles with `--nmc-auth-*` CSS variables

## Usage

```tsx
import { useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import '@nmc/nmc-auth/styles.css';
import {
  AuthProvider,
  createSupabaseAuthAdapter,
  ForgotPasswordForm,
  LoginForm,
  RegisterForm,
  UpdatePasswordForm,
  useAuth,
  type AuthAdapter,
  type AuthViewMode,
  type NmcAuthConfig,
  type UsernameAvailabilityResult,
} from '@nmc/nmc-auth';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

const AUTH_CONFIG: NmcAuthConfig = {
  storageNamespace: 'nmc_app',
  roles: ['user', 'editor', 'admin'],
  features: {
    allowRegister: true,
    allowForgotPassword: true,
    requireUsername: false,
  },
};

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

function AuthScreen({ adapter }: { adapter: AuthAdapter }) {
  const { user, session, loading, signIn, signUp, resetPassword, signOut } = useAuth();
  const [view, setView] = useState<AuthViewMode>('login');

  if (loading) return <p>Checking session...</p>;

  if (user && session) {
    const label =
      user.displayName ??
      (user.username ? `@${user.username}` : (user.email ?? user.id));

    return (
      <div>
        <p>Signed in as {label}</p>
        <button type="button" onClick={() => void signOut()}>
          Sign out
        </button>

        <UpdatePasswordForm
          mode="change"
          onForgotPassword={() => setView('forgot-password')}
          onSubmit={async ({ currentPassword, newPassword }) => {
            if (!user.email || !currentPassword) {
              return { ok: false, message: 'Current password is required.' };
            }

            // Re-authenticate intentionally before updating password; note that a failed
            // updateUser call after signIn can still emit auth state events.
            const verified = await signIn(user.email, currentPassword);
            if (!verified.ok) {
              return { ok: false, message: 'Current password is incorrect.' };
            }

            if (!adapter.updatePassword) {
              return {
                ok: false,
                message: 'Password updates are not supported by this adapter.',
              };
            }

            return adapter.updatePassword(newPassword);
          }}
        />
      </div>
    );
  }

  if (view === 'register') {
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
            return {
              available: false,
              normalized: username,
              reason: 'unavailable',
              message: 'Could not verify username right now.',
              suggestions: [],
            };
          }
          return data;
        }}
        onSubmit={async ({ displayName, username, email, password }) => {
          const result = await signUp(email, password, {
            display_name: displayName,
            ...(username ? { username } : {}),
          });

          if (!result.ok && result.errorCode === 'EMAIL_EXISTS') {
            return result;
          }

          if (!result.ok && result.errorCode === 'USERNAME_LOCKED') {
            return {
              ok: false,
              errorCode: result.errorCode,
              message: 'This username is permanently locked and cannot be reused.',
            };
          }

          if (!result.ok && result.errorCode === 'USERNAME_TAKEN') {
            return {
              ok: false,
              errorCode: result.errorCode,
              message: 'That username is already taken. Please choose another.',
            };
          }

          return result;
        }}
        onSwitchToLogin={() => setView('login')}
      />
    );
  }

  if (view === 'forgot-password') {
    return (
      <ForgotPasswordForm
        onSubmit={async ({ email }) => resetPassword(email)}
        onBackToLogin={() => setView('login')}
      />
    );
  }

  if (view === 'update-password') {
    return (
      <UpdatePasswordForm
        mode="recovery"
        onBackToLogin={() => setView('login')}
        onSubmit={async ({ newPassword }) => {
          if (!adapter.updatePassword) {
            return {
              ok: false,
              message: 'Password updates are not supported by this adapter.',
            };
          }

          return adapter.updatePassword(newPassword);
        }}
      />
    );
  }

  return (
    <LoginForm
      onSubmit={async ({ email, password }) => signIn(email, password)}
      onSwitchToRegister={() => setView('register')}
      onSwitchToForgotPassword={() => setView('forgot-password')}
    />
  );
}

export function App() {
  const adapter = useMemo(
    () =>
      createSupabaseAuthAdapter(supabase, {
        resolveProfileFallback: async (userId) => {
          const { data } = await supabase
            .from('profiles')
            .select('display_name, username')
            .eq('id', userId)
            .maybeSingle();
          return data;
        },
      }),
    []
  );

  return (
    <AuthProvider adapter={adapter} config={AUTH_CONFIG}>
      <AuthScreen adapter={adapter} />
    </AuthProvider>
  );
}
```

## Architecture Notes

- Built with `module: "NodeNext"`, `moduleResolution: "NodeNext"`, and `verbatimModuleSyntax: true` for Node ESM and bundler compatibility.
- Uses `oxlint` + `oxlint-tsgolint` for linting and `prettier` for formatting (avoiding `typescript-eslint` peer dependency conflicts).
- Compiled `dist/` artifacts (JS, `.d.ts`, source maps, and `styles.css`) are tracked in Git so consumers can install without running a `prepare` rebuild script.
- Single source of truth for auth feature flags lives in `NmcAuthConfig.features`.
- Database schemas, RLS policies, username registry/audit RPCs, and privileged server/Edge actions remain outside the client package.

## Build, Typecheck, Lint & Tests

```bash
npm run check
npm run trun

```
