import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAuthAdapter } from './supabase.js';

interface SignUpCall {
  email: string;
  password: string;
  options?: { data?: Record<string, unknown> };
}

function createMockSupabase(options: {
  sessionUser?: {
    id: string;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
    app_metadata?: Record<string, unknown>;
  } | null;
  signUpUser?: {
    id: string;
    identities?: Array<Record<string, unknown>>;
  } | null;
  signInError?: { code?: string; message: string } | null;
  signUpError?: { code?: string; message: string } | null;
  updateUserError?: { code?: string; message: string } | null;
  signOutError?: { code?: string; message: string } | null;
  onSignUp?: (call: SignUpCall) => void;
  onUpdateUser?: (attributes: { password?: string }) => void;
}) {
  let authStateCallback: ((event: string, session: unknown) => void) | undefined;
  let unsubscribed = false;

  const client = {
    auth: {
      async getSession() {
        return {
          data: {
            session: options.sessionUser
              ? {
                  access_token: 'token-1',
                  refresh_token: 'refresh-1',
                  expires_at: 999999,
                  user: options.sessionUser,
                }
              : null,
          },
          error: null,
        };
      },
      onAuthStateChange(cb: (event: string, session: unknown) => void) {
        authStateCallback = cb;
        return {
          data: {
            subscription: {
              unsubscribe() {
                unsubscribed = true;
              },
            },
          },
        };
      },
      async signInWithPassword() {
        return { error: options.signInError ?? null };
      },
      async signUp(call: SignUpCall) {
        options.onSignUp?.(call);
        return {
          data: {
            user:
              options.signUpUser !== undefined
                ? options.signUpUser
                : { id: 'new-user-1', identities: [{ id: 'identity-1' }] },
          },
          error: options.signUpError ?? null,
        };
      },
      async resetPasswordForEmail() {
        return { error: null };
      },
      async updateUser(attributes: { password?: string }) {
        options.onUpdateUser?.(attributes);
        return { error: options.updateUserError ?? null };
      },
      async signOut() {
        return { error: options.signOutError ?? null };
      },
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    emitAuthState(session: unknown) {
      authStateCallback?.('SIGNED_IN', session);
    },
    isUnsubscribed() {
      return unsubscribed;
    },
  };
}

describe('createSupabaseAuthAdapter', () => {
  it('returns AUTH_NOT_CONFIGURED when supabase client is null', async () => {
    const adapter = createSupabaseAuthAdapter(null);
    assert.equal(await adapter.getSession(), null);

    const signIn = await adapter.signInWithPassword('a@example.com', 'secret123');
    assert.equal(signIn.ok, false);
    assert.equal(signIn.errorCode, 'AUTH_NOT_CONFIGURED');

    const signUp = await adapter.signUpWithPassword('a@example.com', 'secret123');
    assert.equal(signUp.ok, false);
    assert.equal(signUp.errorCode, 'AUTH_NOT_CONFIGURED');

    const updateResult = await adapter.updatePassword?.('new-secret123');
    assert.equal(updateResult?.ok, false);
    assert.equal(updateResult?.errorCode, 'AUTH_NOT_CONFIGURED');
  });

  it('hydrates missing displayName and username via resolveProfileFallback', async () => {
    const { client } = createMockSupabase({
      sessionUser: {
        id: 'user-1',
        email: 'user@example.com',
        user_metadata: {},
      },
    });

    const adapter = createSupabaseAuthAdapter(client, {
      resolveProfileFallback: async (userId) => {
        assert.equal(userId, 'user-1');
        return {
          display_name: 'Rahul Dev',
          username: 'rahul_dev',
        };
      },
    });

    const session = await adapter.getSession();
    assert.equal(session?.user.displayName, 'Rahul Dev');
    assert.equal(session?.user.username, 'rahul_dev');
  });

  it('falls back to base session when resolveProfileFallback throws', async () => {
    const { client } = createMockSupabase({
      sessionUser: {
        id: 'user-2',
        email: 'user2@example.com',
        user_metadata: { display_name: 'Existing Name' },
      },
    });

    const adapter = createSupabaseAuthAdapter(client, {
      resolveProfileFallback: async () => {
        throw new Error('DB unavailable');
      },
    });

    const session = await adapter.getSession();
    assert.equal(session?.user.displayName, 'Existing Name');
    assert.equal(session?.user.username, null);
  });

  it('normalizes username and display_name in signUpWithPassword metadata', async () => {
    let capturedCall: SignUpCall | undefined;
    const { client } = createMockSupabase({
      onSignUp(call) {
        capturedCall = call;
      },
    });

    const adapter = createSupabaseAuthAdapter(client);
    const result = await adapter.signUpWithPassword('  a@example.com  ', 'secret123', {
      displayName: '  Azeez M  ',
      username: '  Azeez.Dev_01  ',
    });

    assert.equal(result.ok, true);
    assert.equal(capturedCall?.email, 'a@example.com');
    assert.equal(capturedCall?.options?.data?.display_name, 'Azeez M');
    assert.equal(capturedCall?.options?.data?.username, 'azeez.dev_01');
  });

  it('maps duplicate email errors and obfuscated empty identities to EMAIL_EXISTS', async () => {
    const explicitDuplicate = createSupabaseAuthAdapter(
      createMockSupabase({
        signUpError: {
          code: 'email_exists',
          message: 'A user with this email address has already been registered',
        },
      }).client
    );
    const explicitResult = await explicitDuplicate.signUpWithPassword(
      'existing@example.com',
      'secret123'
    );
    assert.equal(explicitResult.ok, false);
    assert.equal(explicitResult.errorCode, 'EMAIL_EXISTS');
    assert.match(explicitResult.message ?? '', /existing@example\.com/);

    const obfuscatedDuplicate = createSupabaseAuthAdapter(
      createMockSupabase({
        signUpUser: { id: 'existing-user-id', identities: [] },
      }).client
    );
    const obfuscatedResult = await obfuscatedDuplicate.signUpWithPassword(
      'existing@example.com',
      'secret123'
    );
    assert.equal(obfuscatedResult.ok, false);
    assert.equal(obfuscatedResult.errorCode, 'EMAIL_EXISTS');
  });

  it('maps unique username violations to USERNAME_TAKEN', async () => {
    const { client } = createMockSupabase({
      signUpError: {
        code: '23505',
        message:
          'duplicate key value violates unique constraint "idx_profiles_username"',
      },
    });

    const adapter = createSupabaseAuthAdapter(client);
    const result = await adapter.signUpWithPassword('a@example.com', 'secret123', {
      username: 'rahul_dev',
    });

    assert.equal(result.ok, false);
    assert.equal(result.errorCode, 'USERNAME_TAKEN');
  });

  it('maps locked username violations from explicit and database errors to USERNAME_LOCKED', async () => {
    const explicitLocked = createSupabaseAuthAdapter(
      createMockSupabase({
        signUpError: {
          code: 'USERNAME_LOCKED',
          message: 'username_registry status is released_locked',
        },
      }).client
    );
    const explicitResult = await explicitLocked.signUpWithPassword(
      'a@example.com',
      'secret123',
      { username: 'old_handle' }
    );
    assert.equal(explicitResult.ok, false);
    assert.equal(explicitResult.errorCode, 'USERNAME_LOCKED');

    // Verify PostgreSQL/RPC errors without an explicit USERNAME_LOCKED code still map.
    const pgLocked = createSupabaseAuthAdapter(
      createMockSupabase({
        signUpError: {
          code: 'P0001',
          message: 'username_registry status is released_locked',
        },
      }).client
    );
    const pgResult = await pgLocked.signUpWithPassword('b@example.com', 'secret123', {
      username: 'old_handle',
    });
    assert.equal(pgResult.ok, false);
    assert.equal(pgResult.errorCode, 'USERNAME_LOCKED');
  });

  it('updates password via supabase.auth.updateUser and maps errors', async () => {
    let updatedPassword: string | undefined;
    const { client } = createMockSupabase({
      onUpdateUser(attributes) {
        updatedPassword = attributes.password;
      },
    });

    const adapter = createSupabaseAuthAdapter(client);
    const okResult = await adapter.updatePassword?.('next-secret123');
    assert.equal(okResult?.ok, true);
    assert.equal(updatedPassword, 'next-secret123');

    const failingClient = createMockSupabase({
      updateUserError: { message: 'Weak password' },
    }).client;
    const failingAdapter = createSupabaseAuthAdapter(failingClient);
    const failResult = await failingAdapter.updatePassword?.('123');
    assert.equal(failResult?.ok, false);
    assert.equal(failResult?.errorCode, 'AUTH_UPDATE_PASSWORD_FAILED');
  });

  it('maps sign-in and sign-out errors and unsubscribes auth listener', async () => {
    const { client, emitAuthState, isUnsubscribed } = createMockSupabase({
      signInError: { code: 'invalid_credentials', message: 'Invalid login' },
      signOutError: { message: 'Sign out failed' },
    });

    const adapter = createSupabaseAuthAdapter(client);
    const receivedIds: Array<string | null> = [];
    const unsubscribe = adapter.onAuthStateChange((session) => {
      receivedIds.push(session?.user.id ?? null);
    });

    emitAuthState({
      access_token: 'token-2',
      user: { id: 'user-3', email: 'u3@example.com', user_metadata: {} },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(receivedIds, ['user-3']);

    unsubscribe();
    assert.equal(isUnsubscribed(), true);

    const signIn = await adapter.signInWithPassword('u3@example.com', 'wrong');
    assert.equal(signIn.ok, false);
    assert.equal(signIn.errorCode, 'invalid_credentials');

    const signOut = await adapter.signOut();
    assert.equal(signOut.ok, false);
    assert.equal(signOut.errorCode, 'AUTH_SIGN_OUT_FAILED');
  });
});
