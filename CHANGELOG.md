# Changelog

All notable changes to `@nmc/nmc-auth` are documented in this file.

## [0.1.0] - 2026-12-19

### Added
- Core auth contracts (`AuthAdapter`, `AuthSession`, `AuthUser`, `AuthActionResult`, `NmcAuthConfig`).
- Supabase auth adapter (`createSupabaseAuthAdapter`) with fallback handling when no client is provided.
- React `AuthProvider` and `useAuth` hook with session hydration and auth state subscriptions.
- UI components (`LoginForm`, `RegisterForm`, `ForgotPasswordForm`) with `useId()` accessibility and configurable password length.
- Subpath exports for `.`, `./ui`, and `./adapters/supabase` with TypeScript declarations.