# Changelog

All notable changes to `@nmc/nmc-auth` are documented in this file.

## [0.1.2] - 2026-12-21

### Changed
- Lowered `engines` requirements in `package.json` to `node >=24.22.1` and `npm >=10.9.2` to align with Cloudflare build environments.
- Updated `check` script in `package.json` to run `npm run typecheck && npm run prepare`.
- Removed `dist` from `.gitignore` and tracked compiled `dist/` build artifacts (JavaScript bundles, `.d.ts` declarations, and source maps) to support consumers without requiring a `prepare` rebuild.
- Refreshed `package-lock.json` via `npm update` (`0` vulnerabilities).

## [0.1.1] - 2026-12-20

### Fixed
- Resolved Node.js v26 / Vitest ESM `ERR_MODULE_NOT_FOUND` errors by adding explicit `.js` extensions to relative imports across `src/index.ts`, `src/adapters/supabase.ts`, and `src/ui/*`.
- Fixed `AuthContextValue` re-export placement in `src/index.ts` (`TS2305`) so it exports from `./ui/index.js` rather than `./types.js`.
- Added defensive cleanup handling (`unsubscribe?.()`) in `AuthProvider` and `try/catch` guards around form `onSubmit` handlers in `LoginForm`, `RegisterForm`, and `ForgotPasswordForm`.

### Changed
- Migrated `tsconfig.json` to `module: "NodeNext"`, `moduleResolution: "NodeNext"`, and `verbatimModuleSyntax: true`, with `node_modules` and `dist` excluded.
- Added `./types` subpath export and `engines` constraints (`node >=26.15.1`, `npm >=11.21.3`) in `package.json`.
- Updated `clean`, `rebuild`, and `prepare` scripts to prevent stale `dist/` artifacts during builds and Git installs.
- Aligned `peerDependencies` and `devDependencies` (`react ^19.3.1`, `@supabase/supabase-js ^2.120.1`, `typescript ~7.0.2`, `@types/node ^26.6.12`).

## [0.1.0] - 2026-12-19

### Added
- Core auth contracts (`AuthAdapter`, `AuthSession`, `AuthUser`, `AuthActionResult`, `NmcAuthConfig`).
- Supabase auth adapter (`createSupabaseAuthAdapter`) with fallback handling when no client is provided.
- React `AuthProvider` and `useAuth` hook with session hydration and auth state subscriptions.
- UI components (`LoginForm`, `RegisterForm`, `ForgotPasswordForm`) with `useId()` accessibility and configurable password length.
- Subpath exports for `.`, `./ui`, and `./adapters/supabase` with TypeScript declarations.