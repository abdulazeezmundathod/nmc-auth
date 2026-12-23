import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  AuthActionResult,
  AuthAdapter,
  AuthSession,
  AuthSignUpMetadata,
} from '../types.js';

interface RawSupabaseSession {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  user: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
    app_metadata?: Record<string, unknown>;
  };
}

function normalizeOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeUsername(value: unknown): string | undefined {
  const normalized = normalizeOptionalString(value)?.toLowerCase();
  return normalized;
}

function mapSession(rawSession: RawSupabaseSession | null): AuthSession | null {
  if (!rawSession) return null;

  const roleFromApp = normalizeOptionalString(rawSession.user.app_metadata?.role);
  const displayName =
    normalizeOptionalString(rawSession.user.user_metadata?.display_name) ??
    normalizeOptionalString(rawSession.user.user_metadata?.displayName);
  const username = normalizeUsername(rawSession.user.user_metadata?.username);

  return {
    accessToken: rawSession.access_token,
    refreshToken: rawSession.refresh_token,
    expiresAt: rawSession.expires_at,
    user: {
      id: rawSession.user.id,
      displayName: displayName ?? null,
      email: rawSession.user.email ?? null,
      username: username ?? null,
      role: roleFromApp,
      metadata: rawSession.user.user_metadata,
    },
  };
}

function createUnconfiguredAuthAdapter(): AuthAdapter {
  const unavailableError: AuthActionResult = {
    ok: false,
    message:
      'Supabase environment variables are missing; authentication is disabled.',
    errorCode: 'AUTH_NOT_CONFIGURED',
  };

  return {
    async getSession() {
      return null;
    },
    onAuthStateChange() {
      return () => { };
    },
    async signInWithPassword() {
      return unavailableError;
    },
    async signUpWithPassword() {
      return unavailableError;
    },
    async resetPasswordForEmail() {
      return unavailableError;
    },
    async signOut() {
      return { ok: true, message: 'Signed out.' };
    },
  };
}

export function createSupabaseAuthAdapter(
  supabase: SupabaseClient | null,
  defaultRedirectTo?: string
): AuthAdapter {
  if (!supabase) {
    return createUnconfiguredAuthAdapter();
  }

  return {
    async getSession() {
      const { data, error } = await supabase.auth.getSession();
      if (error) return null;
      return mapSession(data.session as RawSupabaseSession | null);
    },

    onAuthStateChange(callback) {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        callback(mapSession(session as RawSupabaseSession | null));
      });
      return () => {
        data.subscription.unsubscribe();
      };
    },

    async signInWithPassword(email, password): Promise<AuthActionResult> {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return {
          ok: false,
          message: error.message,
          errorCode: error.code ?? 'AUTH_SIGN_IN_FAILED',
        };
      }

      return { ok: true, message: 'Signed in successfully.' };
    },

    async signUpWithPassword(
      email,
      password,
      metadata?: AuthSignUpMetadata
    ): Promise<AuthActionResult> {
      const normalizedMetadata: Record<string, unknown> = {
        ...(metadata ?? {}),
      };

      const displayName =
        normalizeOptionalString(metadata?.display_name) ??
        normalizeOptionalString(metadata?.displayName);
      const username = normalizeUsername(metadata?.username);

      if (displayName) {
        normalizedMetadata.display_name = displayName;
      }
      if (username) {
        normalizedMetadata.username = username;
      }

      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options:
          Object.keys(normalizedMetadata).length > 0
            ? { data: normalizedMetadata }
            : undefined,
      });

      if (error) {
        return {
          ok: false,
          message: error.message,
          errorCode: error.code ?? 'AUTH_SIGN_UP_FAILED',
        };
      }

      return {
        ok: true,
        message: 'Registration complete. Check your inbox to verify your email.',
      };
    },

    async resetPasswordForEmail(
      email,
      redirectTo
    ): Promise<AuthActionResult> {
      const targetRedirect = redirectTo ?? defaultRedirectTo;
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        targetRedirect ? { redirectTo: targetRedirect } : undefined
      );

      if (error) {
        return {
          ok: false,
          message: error.message,
          errorCode: error.code ?? 'AUTH_RESET_FAILED',
        };
      }

      return {
        ok: true,
        message: 'Password reset link sent to your email.',
      };
    },

    async signOut(): Promise<AuthActionResult> {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return {
          ok: false,
          message: error.message,
          errorCode: error.code ?? 'AUTH_SIGN_OUT_FAILED',
        };
      }

      return { ok: true, message: 'Signed out.' };
    },
  };
}