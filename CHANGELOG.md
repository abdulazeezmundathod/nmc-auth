# Changelog

All notable changes to `@nmc/nmc-auth` are documented in this file.

## [0.3.4] - 2026-12-30

### Changed

- Hardened `scripts/run-tests.mjs` with pre-compile `.test-dist` cleanup and safer exit-code resolution.
- Extended `package.json` `format` and `format:check` scripts to cover `docs/**/*.md`.
- Updated `README.md`, `docs/usage.md`, and `docs/recipes.md` for the `v0.3.x` subpath exports (`./backup`), account lifecycle components, optional guest login, and package scope boundaries.

## [0.3.3] - 2026-12-30

### Added

- Added `ChangeEmailForm` (`src/ui/ChangeEmailForm.tsx`) with current/pending email status, validation, `aria-busy`, `role="alert"` / `role="status"`, and `mountedRef` unmount safety.
- Added `ClaimAccountForm` (`src/ui/ClaimAccountForm.tsx`) for guest-to-permanent account claiming with `PasswordInput` reuse, `CLAIM_CONFLICT` sign-in guidance, and `mountedRef` unmount safety.
- Added `src/ui/uiForms.test.ts` to verify callable UI form exports and props contracts.

### Changed

- Extended `LoginForm` and `LoginFormProps` with optional `onContinueAsGuest`, `guestLabel`, and `isGuestSubmitting` props while keeping double-click locking across submit flows.
- Exported `ChangeEmailForm`, `ClaimAccountForm`, and their props types from `./ui` and the root barrel.
- Expanded `src/styles.css` (`@layer components`, `--nmc-auth-*`, `data-nmc-auth`) with styles for `meta-list` and `secondary-button`.

## [0.3.2] - 2026-12-30

### Added

- Added Web Crypto (`crypto.subtle`) PBKDF2-SHA256 + AES-GCM AEAD encryption and decryption (`encryptBackupPayload`, `decryptBackupPayload`) in `src/backup/crypto.ts` with domain-bound AAD and browser/Node-compatible base64 helpers.
- Added `restoreBackupEnvelope` (`src/backup/restore.ts`) supporting `merge` and `replace` modes, size/schema pre-flight checks, decrypt-before-touch, and safety snapshot rollback.
- Added `src/backup/index.ts` and `src/backup/crypto.test.ts` covering round-trip encryption, wrong passphrase/AAD tampering, and rollback behavior.

### Changed

- Wired `./backup` subpath export in `package.json` to `dist/backup/index.js`.

## [0.3.1] - 2026-12-30

### Added

- Added optional `signInAnonymously`, `claimAccount`, and `changeEmail` support to `createSupabaseAuthAdapter` and `AuthProvider` / `useAuth`.

### Changed

- Mapped `is_anonymous` and `new_email` from Supabase sessions into `AuthUser.isAnonymous` and `AuthUser.pendingEmail`.
- Added error mapping for `AUTH_RATE_LIMITED`, `USERNAME_COOLDOWN`, and `CLAIM_CONFLICT`.
- Added `onAuthStateChange` stale-async race guards and expanded `src/adapters/supabase.test.ts`.

## [0.3.0] - 2026-12-30

### Added

- Split `src/types.ts` into modular contracts (`src/types/auth.ts`, `src/types/backup.ts`, `src/types/claim.ts`) while keeping `src/types.ts` as a backward-compatible barrel.
- Added encrypted backup envelope schema validation (`src/backup/schema.ts` and `src/backup/schema.test.ts`).

### Changed

- Expanded `AuthErrorCode` with rate-limit, username cooldown, claim conflict, and `BACKUP_*` codes.

## [0.2.12] - 2026-12-30

### Added

- Added `USERNAME_CHANGE_FAILED` error code to `AuthErrorCode` in `src/types.ts`.
- Added `try/catch` error handling in `createSupabaseAuthAdapter.changeUsername` (`src/adapters/supabase.ts`) mapping unexpected hook rejections to `USERNAME_CHANGE_FAILED`, with unit test coverage in `src/adapters/supabase.test.ts` (including `updateUser` payload assertions; `34/34` tests passing).
- Added `mountedRef` lifecycle guards in `UpdatePasswordForm` (`src/ui/UpdatePasswordForm.tsx`) and `RegisterForm` (`src/ui/RegisterForm.tsx`) to prevent post-unmount state updates.

### Changed

- Preserved `refreshSession` fallback to `getSession()` hydration when `supabase.auth.refreshSession` is unavailable or fails, maintaining compatibility with existing adapter tests.
- Tightened `changeUsername` RPC error mapping in `docs/usage.md` (removing the `USERNAME_TAKEN` fallback) and defaulted `RoleGate` to `strict = true` in `docs/recipes.md`.
- Updated `README.md` installation tags to `#v0.2.12`, aligned exports/docs summaries, and rebuilt tracked `dist/` artifacts.

## [0.2.11] - 2026-12-29

### Added

- Added `stripLeadingAt` in `src/utils/username.ts` and `NFKC` compatibility normalization in `normalizeUsername`, re-exported from `src/index.ts`.
- Added `UsernameChangeInput`, `UsernameChangeResult`, and `AUTH_IDENTIFIER_UNSUPPORTED` in `src/types.ts`, plus optional `resolveEmailForUsername` and `changeUsername` hooks on `SupabaseAuthAdapterOptions` and `AuthAdapter`.
- Added `signInWithIdentifier` and `changeUsername` support in `createSupabaseAuthAdapter` (`src/adapters/supabase.ts`) with enumeration-safe generic error masking for username lookups.
- Added `signInWithIdentifier`, `changeUsername`, and `refreshSession` to `AuthContextValue` in `src/ui/AuthProvider.tsx`.
- Added unit tests in `src/utils/username.test.ts` and `src/adapters/supabase.test.ts` covering identifier resolution, leading `@` stripping, enumeration masking, and `changeUsername` delegation.
- Added format/length validation (`isLikelyUsernameIdentifier` using `DEFAULT_MIN_USERNAME_LENGTH` and `DEFAULT_MAX_USERNAME_LENGTH`) before invoking `resolveEmailForUsername` in `signInWithIdentifier`, masking invalid identifiers identically to missing lookups.
- Added `docs/usage.md` and `docs/recipes.md` for full-screen integration and task-focused app patterns.

### Changed

- Updated `LoginForm` (`src/ui/LoginForm.tsx`) to accept email or username via `identifier` (`onSubmit({ identifier, password })`) with optional `identifierLabel` and `identifierPlaceholder`.
- Preserved authoritative `rawSession.user.new_email` over stale `pending_email` profile fallbacks during session hydration in `createSupabaseAuthAdapter`.
- Expanded `src/adapters/supabase.test.ts` with coverage for authoritative `new_email` precedence, invalid/short username masking, and `changeUsername` hook error propagation.
- Updated `README.md` with `#v0.2.11` installation tags, a concise quick-start example, links to `docs/usage.md` and `docs/recipes.md`, and restored UX/fallback details (`PASSWORD_RECOVERY` navigation, email-less account fallbacks, `returnLabel`, and explicit `RegisterForm` props).
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.11`.

## [0.2.10] - 2026-12-27

### Added

- Added `AuthReturnContext` and `AuthReturnState` (`context`, `isAuthenticated`, `session`) in `src/types.ts` and re-exported them from `src/index.ts`.
- Added `defaultEmail` support in `ForgotPasswordForm` to prefill when available without overriding user edits.

### Changed

- Replaced `onBackToLogin` in `ForgotPasswordForm` and `UpdatePasswordForm` with SSOT context-driven `onReturn` and configurable `returnLabel` (reading `session` from `useAuth()` without hardcoding app routes or labels).
- Updated `README.md` installation tags to `#v0.2.10` and aligned usage examples with `onReturn` / `returnLabel`.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.10`.

## [0.2.9] - 2026-12-27

### Added

- Added `PasswordInput` (`src/ui/PasswordInput.tsx`) with accessible show/hide toggle (`aria-label`, `aria-pressed`) and `data-nmc-auth` hooks.
- Added `UpdatePasswordForm` (`src/ui/UpdatePasswordForm.tsx`) supporting both `change` (with current password and a `Forgot password?` link on the right side of the label) and `recovery` modes.
- Added `validatePasswordInput` (`src/ui/passwordValidation.ts`) and unit tests (`src/ui/passwordValidation.test.ts`), wired into `package.json`'s `test` script.
- Added optional `updatePassword` method to `AuthAdapter` (`src/types.ts`), implemented in `createSupabaseAuthAdapter` (`src/adapters/supabase.ts`), with `AUTH_UPDATE_PASSWORD_FAILED` error code and unit tests in `src/adapters/supabase.test.ts`.
- Added `showConfirmPassword` / `requireConfirmPassword` props to `RegisterForm` and confirm password validation.
- Added `label-row`, `password-field`, `password-input`, and `password-toggle` base rules in `src/styles.css`.

### Changed

- Updated `LoginForm` and `RegisterForm` to use `PasswordInput` with show/hide password toggles.
- Updated `src/ui/index.ts` and `src/index.ts` to export `PasswordInput`, `UpdatePasswordForm`, `validatePasswordInput`, and related types.
- Updated `README.md` installation tags to `#v0.2.9` and documented `UpdatePasswordForm` usage.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.9`.

## [0.2.8] - 2026-12-27

### Added

- Added `EMAIL_EXISTS` to `AuthErrorCode` (`src/types.ts`) for existing/duplicate email sign-up detection.
- Added unit tests in `src/adapters/supabase.test.ts` verifying both explicit duplicate email errors and obfuscated empty-`identities` responses map to `EMAIL_EXISTS`.

### Changed

- Updated `createSupabaseAuthAdapter` (`src/adapters/supabase.ts`) with `isDuplicateEmailError`, `classifySignUpError`, and `hasObfuscatedExistingUser` to guide users toward sign-in or password reset without exposing account existence details.
- Updated `README.md` installation tags to `#v0.2.8`.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.8`.

## [0.2.7] - 2026-12-27

### Fixed

- Updated `RegisterForm` (`src/ui/RegisterForm.tsx`) to reconcile browser autofill values via `requestAnimationFrame`, timeout, `onInput`, and `onBlur` hooks so auto-filled emails derive clean usernames reliably.
- Added `deriveUsernameCandidate` to strip `@domain` before deriving/validating usernames, preventing full email addresses from leaking into the username field or availability checks on paste/autofill.
- Reconciled DOM input refs inside `handleSubmit` to avoid submitting stale React state.

### Changed

- Updated `README.md` installation tags to `#v0.2.7`.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.7`.

## [0.2.6] - 2026-12-26

### Fixed

- Fixed GitHub Actions CI workflow (`.github/workflows/ci.yml`) by removing the monorepo `packages/nmc-auth/` prefix from `cache-dependency-path` and `working-directory` so checks run cleanly in the standalone repository.

### Changed

- Updated `README.md` installation tags to `#v0.2.6`.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.6`.

## [0.2.5] - 2026-12-26

### Added

- Documented Supabase `check_username_availability` RPC integration (5 suggestions + rate limiting) in `README.md` alongside the consolidated `v0.1.0`–`v0.2.5` database migration.

### Changed

- Updated `README.md` installation tags to `#v0.2.5` and fixed JSX syntax in `RegisterForm`, `ForgotPasswordForm`, `LoginForm`, and `AuthProvider` usage examples.
- Normalized `.gitattributes` line-ending rules (`* text=auto eol=lf`, `*.sql`, lockfile metadata) to keep cross-platform diffs clean.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.5`.

## [0.2.4] - 2026-12-26

### Added

- Added `USERNAME_LOCKED` error classification and mapping in `createSupabaseAuthAdapter` (`src/adapters/supabase.ts`) for released/locked username violations.
- Added `src/adapters/supabase.test.ts` covering unconfigured client handling, `resolveProfileFallback` hydration and error fallback, signup metadata normalization, `USERNAME_TAKEN` / `USERNAME_LOCKED` mapping, auth state listeners, and sign-in/sign-out error mapping.
- Added `oxlint` and `oxlint-tsgolint` to `package.json` and configured CI/editor tooling (`ci.yml` indentation fix, Oxc extension recommendation).

### Changed

- Replaced `typescript-eslint` / ESLint tooling with `oxlint` + `prettier` + `node:test` scripts (`check`, `trun`) to avoid TypeScript peer dependency conflicts.
- Refactored `normalizeUsername` (`src/utils/username.ts`) to strip ASCII control characters and whitespace without inline `no-control-regex` disable comments, and removed redundant spread fallbacks in `src/adapters/supabase.ts`.
- Updated `README.md` installation tags to `#v0.2.4`, fixed JSX prop examples, and documented `USERNAME_LOCKED` handling.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.4`.

## [0.2.3] - 2026-12-26

### Added

- Added `AuthErrorCode`, `ProfileFallbackRecord`, and `SupabaseAuthAdapterOptions` in `src/types.ts`.
- Added `USERNAME_TAKEN` error code mapping for unique/username conflicts in `createSupabaseAuthAdapter` (`src/adapters/supabase.ts`).
- Added optional `resolveProfileFallback` session hydration support in `createSupabaseAuthAdapter`.
- Added built-in `node:test` unit tests in `src/utils/username.test.ts` and wired `test` / `check` scripts in `package.json` with `tsconfig.build.json` and `tsconfig.test.json`.

### Changed

- Updated `normalizeUsername` and `deriveUsernameFromEmail` (`src/utils/username.ts`) to preserve internal separators while trimming edge non-alphanumeric characters and stripping `+` email aliases during derivation.
- Updated `README.md` installation tags to `#v0.2.3`, documented `resolveProfileFallback` and `USERNAME_TAKEN` handling, and fixed JSX usage examples.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.3`.

## [0.2.2] - 2026-12-26

### Added

- Added `src/utils/username.ts` with `normalizeUsername`, `deriveUsernameFromEmail`, `validateUsernameFormat`, `RESERVED_USERNAMES`, `DEFAULT_MIN_USERNAME_LENGTH`, and `DEFAULT_MAX_USERNAME_LENGTH`.
- Added `./utils/username` subpath export in `package.json` and re-exported username helpers and types from `src/index.ts`.
- Added `UsernameAvailabilityReason`, `UsernameAvailabilityResult`, and `UsernameValidationResult` types in `src/types.ts`.
- Added `onCheckUsername`, `autoDeriveUsernameFromEmail`, and `usernameCheckDebounceMs` props to `RegisterForm` with manual override protection, stale async request guards, and clickable suggestion chips.
- Added `data-nmc-auth` base styles in `src/styles.css` for hints, availability feedback, and username suggestion chips.

### Changed

- Updated `README.md` installation tags to `#v0.2.2`, documented `./utils/username` and `RegisterForm` username hooks, and fixed JSX syntax in usage examples.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.2`.

## [0.2.1] - 2026-12-25

### Added

- Added `src/styles.css` with `--nmc-auth-*` CSS variables and `@layer components` base rules for forms, inputs, alerts, and buttons.
- Added `./styles.css` subpath export in `package.json` and copied `src/styles.css` into `dist/styles.css` during `npm run build`.
- Added semantic `data-nmc-auth` hooks to UI form components for customizable styling without requiring Tailwind config overrides.

### Changed

- Updated `README.md` installation tags to `#v0.2.1`, documented `@nmc/nmc-auth/styles.css`, and fixed JSX usage examples.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.1`.

## [0.2.0] - 2026-12-23

### Added

- Added optional `username` and `displayName` fields (`string | null`) to `AuthUser` in `src/types.ts`.
- Added `AuthSignUpMetadata` interface and exported it from `src/index.ts` and `./types`.
- Added optional `username` input field to `RegisterForm` with `showUsernameField` and `requireUsername` props, plus `requireUsername` in `AuthFeatureFlags`.

### Changed

- Updated `createSupabaseAuthAdapter` (`src/adapters/supabase.ts`) to normalize and map `username` (lowercased) and `display_name` / `displayName` during session mapping and `signUpWithPassword`.
- Updated `RegisterForm` field order to Display name, Email, Username (optional), and Password.
- Updated `README.md` installation tags to `#v0.2.0` and fixed JSX syntax in usage examples.
- Rebuilt tracked `dist/` artifacts and declarations for `v0.2.0`.

## [0.1.3] - 2026-12-21

### Fixed

- Replaced deprecated React `FormEvent<HTMLFormElement>` event typing with `SyntheticEvent<HTMLFormElement>` in `LoginForm`, `RegisterForm`, and `ForgotPasswordForm`.

### Changed

- Rebuilt tracked `dist/` artifacts and declarations for `v0.1.3`.

## [0.1.2] - 2026-12-21

### Fixed

- Fixed Markdown autolink syntax in `README.md` Git installation commands and corrected JSX prop examples.
- Aligned `@types/react-dom` (`^19.3.0`) and `@types/node` (`^24.0.0`) with `peerDependencies` and `engines.node` (`>=24.22.1`).
- Reset `loading` state to `true` in `AuthProvider` when the `adapter` instance changes to prevent stale session UI.

### Changed

- Lowered `engines` requirements in `package.json` to `node >=24.22.1` and `npm >=10.9.2` to align with Cloudflare build environments.
- Updated `check` script in `package.json` to run `npm run typecheck && npm run prepare`.
- Removed `dist` from `.gitignore` and tracked compiled `dist/` build artifacts (JavaScript bundles, `.d.ts` declarations, and source maps) to support consumers without requiring a `prepare` rebuild.
- Refreshed `package-lock.json` via `npm update` (`0` vulnerabilities).

## [0.1.1] - 2026-12-20

### Fixed

- Resolved Node.js / Vitest ESM `ERR_MODULE_NOT_FOUND` errors by adding explicit `.js` extensions to relative imports across `src/index.ts`, `src/adapters/supabase.ts`, and `src/ui/*`.
- Fixed `AuthContextValue` re-export placement in `src/index.ts` (`TS2305`) so it exports from `./ui/index.js` rather than `./types.js`.
- Added defensive cleanup handling (`unsubscribe?.()`) in `AuthProvider` and `try/catch` guards around form `onSubmit` handlers in `LoginForm`, `RegisterForm`, and `ForgotPasswordForm`.

### Changed

- Migrated `tsconfig.json` to `module: "NodeNext"`, `moduleResolution: "NodeNext"`, and `verbatimModuleSyntax: true`, with `node_modules` and `dist` excluded.
- Added `./types` subpath export and `engines` constraints in `package.json`.
- Updated `clean`, `rebuild`, and `prepare` scripts to prevent stale `dist/` artifacts during builds and Git installs.
- Aligned `peerDependencies` and `devDependencies` (`react ^19.3.1`, `@supabase/supabase-js ^2.120.1`, `typescript ~7.0.2`).

## [0.1.0] - 2026-12-19

### Added

- Core auth contracts (`AuthAdapter`, `AuthSession`, `AuthUser`, `AuthActionResult`, `NmcAuthConfig`).
- Supabase auth adapter (`createSupabaseAuthAdapter`) with fallback handling when no client is provided.
- React `AuthProvider` and `useAuth` hook with session hydration and auth state subscriptions.
- UI components (`LoginForm`, `RegisterForm`, `ForgotPasswordForm`) with `useId()` accessibility and configurable password length.
- Subpath exports for `.`, `./ui`, and `./adapters/supabase` with TypeScript declarations.
