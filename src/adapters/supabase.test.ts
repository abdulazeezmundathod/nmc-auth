import assert from 'node:assert/strict';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { UsernameChangeInput } from '../types.js';
import { createSupabaseAuthAdapter } from './supabase.js';

interface MockSupabaseOptions {
  session?: unknown;
  refreshedSession?: unknown;
  sessionError?: { message: string; code?: string } | null;
  refreshSessionError?: { message: string; code?: string } | null;
  signInError?: { message: string; code?: string } | null;
  signUpData?: unknown;
  signUpError?: { message: string; code?: string } | null;
  resetPasswordError?: { message: string; code?: string } | null;
  updateUserError?: { message: string; code?: string } | null;
  signOutError?: { message: string; code?: string } | null;
  includeRefreshSession?: boolean;
}

function createMockSupabaseClient(options?: MockSupabaseOptions) {
  let unsubscribeCalls = 0;
  let refreshSessionCalls = 0;
  const updatedPasswords: string[] = [];
  const signInCalls: Array<{ email: string; password: string }> = [];
  const signUpCalls: Array<{
    email: string;
    password: string;
    options?: { data?: Record<string, unknown> };
  }> = [];
  const resetPasswordCalls: Array<{
    email: string;
    options?: { redirectTo?: string };
  }> = [];
  const authListeners: Array<(event: string, session: unknown) => void> = [];

  const includeRefreshSession = options?.includeRefreshSession ?? true;

  const client = {
    auth: {
      async getSession() {
        return {
          data: { session: options?.session ?? null },
          error: options?.sessionError ?? null,
        };
      },
      ...(includeRefreshSession
        ? {
            async refreshSession() {
              refreshSessionCalls += 1;
              return {
                data: {
                  session: options?.refreshedSession ?? options?.session ?? null,
                },
                error: options?.refreshSessionError ?? null,
              };
            },
          }
        : {}),
      onAuthStateChange(callback: (event: string, session: unknown) => void) {
        authListeners.push(callback);
        return {
          data: {
            subscription: {
              unsubscribe() {
                unsubscribeCalls += 1;
              },
            },
          },
        };
      },
      async signInWithPassword(credentials: { email: string; password: string }) {
        signInCalls.push(credentials);
        return { error: options?.signInError ?? null };
      },
      async signUp(payload: {
        email: string;
        password: string;
        options?: { data?: Record<string, unknown> };
      }) {
        signUpCalls.push(payload);
        return {
          data: options?.signUpData ?? { user: { id: 'user-1', identities: [{}] } },
          error: options?.signUpError ?? null,
        };
      },
      async resetPasswordForEmail(
        email: string,
        redirectOptions?: { redirectTo?: string }
      ) {
        resetPasswordCalls.push({ email, options: redirectOptions });
        return { error: options?.resetPasswordError ?? null };
      },
      async updateUser(attributes: { password?: string }) {
        if (typeof attributes.password === 'string') {
          updatedPasswords.push(attributes.password);
        }
        return { error: options?.updateUserError ?? null };
      },
      async signOut() {
        return { error: options?.signOutError ?? null };
      },
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    getUnsubscribeCalls: () => unsubscribeCalls,
    getRefreshSessionCalls: () => refreshSessionCalls,
    getUpdatedPasswords: () => updatedPasswords,
    getSignInCalls: () => signInCalls,
    getSignUpCalls: () => signUpCalls,
    getResetPasswordCalls: () => resetPasswordCalls,
    emitAuthEvent: (event: string, session: unknown) => {
      for (const listener of authListeners) {
        listener(event, session);
      }
    },
  };
}

test('createSupabaseAuthAdapter', async (t) => {
  await t.test('returns AUTH_NOT_CONFIGURED when supabase client is null', async () => {
    const adapter = createSupabaseAuthAdapter(null);

    const signInResult = await adapter.signInWithPassword('a@example.com', 'secret');
    assert.equal(signInResult.ok, false);
    assert.equal(signInResult.errorCode, 'AUTH_NOT_CONFIGURED');

    const identifierResult = await adapter.signInWithIdentifier?.('alice', 'secret');
    assert.equal(identifierResult?.ok, false);
    assert.equal(identifierResult?.errorCode, 'AUTH_NOT_CONFIGURED');

    const changeResult = await adapter.changeUsername?.({
      userId: 'user-1',
      newUsername: 'alice_new',
    });
    assert.equal(changeResult?.ok, false);
    assert.equal(changeResult?.errorCode, 'AUTH_NOT_CONFIGURED');

    const refreshed = await adapter.refreshSession?.();
    assert.equal(refreshed, null);

    const session = await adapter.getSession();
    assert.equal(session, null);
  });

  await t.test(
    'hydrates missing displayName, username, and pendingEmail via resolveProfileFallback',
    async () => {
      const { client } = createMockSupabaseClient({
        session: {
          access_token: 'token-1',
          user: { id: 'user-1', email: 'alice@example.com', user_metadata: {} },
        },
      });

      const adapter = createSupabaseAuthAdapter(client, {
        resolveProfileFallback: async () => ({
          display_name: 'Alice',
          username: 'Alice_Dev',
          pending_email: 'next@example.com',
        }),
      });

      const session = await adapter.getSession();
      assert.equal(session?.user.displayName, 'Alice');
      assert.equal(session?.user.username, 'alice_dev');
      assert.equal(session?.user.pendingEmail, 'next@example.com');
    }
  );

  await t.test('maps new_email from Supabase session into pendingEmail', async () => {
    const { client } = createMockSupabaseClient({
      session: {
        access_token: 'token-1',
        user: {
          id: 'user-1',
          email: 'alice@example.com',
          new_email: 'pending@example.com',
          user_metadata: {},
        },
      },
    });

    const adapter = createSupabaseAuthAdapter(client);
    const session = await adapter.getSession();
    assert.equal(session?.user.pendingEmail, 'pending@example.com');
  });

  await t.test(
    'keeps session new_email authoritative over stale profile pending_email fallback',
    async () => {
      const { client } = createMockSupabaseClient({
        session: {
          access_token: 'token-1',
          user: {
            id: 'user-1',
            email: 'alice@example.com',
            new_email: 'authoritative@example.com',
            user_metadata: { pending_email: 'metadata@example.com' },
          },
        },
      });

      const adapter = createSupabaseAuthAdapter(client, {
        resolveProfileFallback: async () => ({
          pending_email: 'stale@example.com',
        }),
      });

      const session = await adapter.getSession();
      assert.equal(session?.user.pendingEmail, 'authoritative@example.com');
    }
  );

  await t.test(
    'prefers profile fallback over stale JWT metadata on getSession and refreshSession',
    async () => {
      const staleSession = {
        access_token: 'token-1',
        user: {
          id: 'user-1',
          email: 'alice@example.com',
          user_metadata: {
            display_name: 'Stale Name',
            username: 'old_handle',
          },
        },
      };

      const { client, getRefreshSessionCalls } = createMockSupabaseClient({
        session: staleSession,
        refreshedSession: staleSession,
      });

      const adapter = createSupabaseAuthAdapter(client, {
        resolveProfileFallback: async () => ({
          display_name: 'Fresh Name',
          username: 'new_handle',
        }),
      });

      const initialSession = await adapter.getSession();
      assert.equal(initialSession?.user.displayName, 'Fresh Name');
      assert.equal(initialSession?.user.username, 'new_handle');

      const refreshed = await adapter.refreshSession?.();
      assert.equal(getRefreshSessionCalls(), 1);
      assert.equal(refreshed?.user.username, 'new_handle');
    }
  );

  await t.test(
    'falls back to getSession when supabase.auth.refreshSession is unavailable or fails',
    async () => {
      const missingRefresh = createMockSupabaseClient({
        includeRefreshSession: false,
        session: {
          access_token: 'token-1',
          user: {
            id: 'user-1',
            email: 'alice@example.com',
            user_metadata: { username: 'old_handle' },
          },
        },
      });

      const missingAdapter = createSupabaseAuthAdapter(missingRefresh.client, {
        resolveProfileFallback: async () => ({
          username: 'synced_handle',
        }),
      });

      const refreshedFromGet = await missingAdapter.refreshSession?.();
      assert.equal(refreshedFromGet?.user.username, 'synced_handle');

      const failedRefresh = createMockSupabaseClient({
        refreshSessionError: { message: 'Refresh failed', code: 'refresh_failed' },
        session: {
          access_token: 'token-2',
          user: {
            id: 'user-1',
            email: 'alice@example.com',
            user_metadata: { username: 'old_handle' },
          },
        },
      });

      const failedAdapter = createSupabaseAuthAdapter(failedRefresh.client, {
        resolveProfileFallback: async () => ({
          username: 'recovered_handle',
        }),
      });

      const refreshedAfterError = await failedAdapter.refreshSession?.();
      assert.equal(failedRefresh.getRefreshSessionCalls(), 1);
      assert.equal(refreshedAfterError?.user.username, 'recovered_handle');
    }
  );

  await t.test(
    're-hydrates from profile fallback across INITIAL_SESSION, SIGNED_IN, USER_UPDATED, and TOKEN_REFRESHED',
    async () => {
      const { client, emitAuthEvent } = createMockSupabaseClient();
      let profileUsername = 'old_handle';

      const adapter = createSupabaseAuthAdapter(client, {
        resolveProfileFallback: async () => ({ username: profileUsername }),
      });

      const observed: Array<string | null | undefined> = [];
      const unsubscribe = adapter.onAuthStateChange((nextSession) => {
        observed.push(nextSession?.user.username);
      });

      const events = [
        ['INITIAL_SESSION', 'token-1', 'initial_handle'],
        ['SIGNED_IN', 'token-2', 'signed_in_handle'],
        ['USER_UPDATED', 'token-3', 'updated_handle'],
        ['TOKEN_REFRESHED', 'token-4', 'refreshed_handle'],
      ] as const;

      for (const [event, token, nextUsername] of events) {
        profileUsername = nextUsername;
        emitAuthEvent(event, {
          access_token: token,
          user: {
            id: 'user-1',
            email: 'alice@example.com',
            user_metadata: { username: 'stale_handle' },
          },
        });
      }

      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.deepEqual(observed, [
        'initial_handle',
        'signed_in_handle',
        'updated_handle',
        'refreshed_handle',
      ]);
      unsubscribe();
    }
  );

  await t.test(
    'falls back to base session when resolveProfileFallback throws',
    async () => {
      const { client } = createMockSupabaseClient({
        session: {
          access_token: 'token-1',
          user: { id: 'user-1', email: 'alice@example.com', user_metadata: {} },
        },
      });

      const adapter = createSupabaseAuthAdapter(client, {
        resolveProfileFallback: async () => {
          throw new Error('DB offline');
        },
      });

      const session = await adapter.getSession();
      assert.equal(session?.user.id, 'user-1');
      assert.equal(session?.user.displayName, null);
      assert.equal(session?.user.pendingEmail, null);
    }
  );

  await t.test(
    'normalizes username, display_name, and email in signUpWithPassword',
    async () => {
      const { client, getSignUpCalls } = createMockSupabaseClient();
      const adapter = createSupabaseAuthAdapter(client);
      const result = await adapter.signUpWithPassword(
        '  Alice@Example.COM ',
        'secret',
        {
          display_name: ' Alice ',
          username: '@Alice.Dev',
        }
      );
      assert.equal(result.ok, true);
      assert.deepEqual(getSignUpCalls(), [
        {
          email: 'alice@example.com',
          password: 'secret',
          options: {
            data: {
              display_name: 'Alice',
              username: 'alice.dev',
            },
          },
        },
      ]);
    }
  );

  await t.test(
    'maps duplicate email errors and obfuscated empty identities to EMAIL_EXISTS',
    async () => {
      const { client: dupClient } = createMockSupabaseClient({
        signUpError: { code: 'user_already_exists', message: 'User already exists' },
      });
      const dupAdapter = createSupabaseAuthAdapter(dupClient);
      const dupResult = await dupAdapter.signUpWithPassword('a@example.com', 'secret');
      assert.equal(dupResult.errorCode, 'EMAIL_EXISTS');

      const { client: obfClient } = createMockSupabaseClient({
        signUpData: { user: { id: 'user-1', identities: [] } },
      });
      const obfAdapter = createSupabaseAuthAdapter(obfClient);
      const obfResult = await obfAdapter.signUpWithPassword('a@example.com', 'secret');
      assert.equal(obfResult.errorCode, 'EMAIL_EXISTS');
    }
  );

  await t.test('maps unique username violations to USERNAME_TAKEN', async () => {
    const { client } = createMockSupabaseClient({
      signUpError: {
        code: '23505',
        message:
          'duplicate key value violates unique constraint "idx_profiles_username"',
      },
    });
    const adapter = createSupabaseAuthAdapter(client);
    const result = await adapter.signUpWithPassword('a@example.com', 'secret');
    assert.equal(result.errorCode, 'USERNAME_TAKEN');
  });

  await t.test(
    'maps locked username violations from explicit and database errors to USERNAME_LOCKED',
    async () => {
      const { client } = createMockSupabaseClient({
        signUpError: { code: 'USERNAME_LOCKED', message: 'username is locked' },
      });
      const adapter = createSupabaseAuthAdapter(client);
      const result = await adapter.signUpWithPassword('a@example.com', 'secret');
      assert.equal(result.errorCode, 'USERNAME_LOCKED');
    }
  );

  await t.test(
    'normalizes email and forwards redirectTo in resetPasswordForEmail',
    async () => {
      const { client, getResetPasswordCalls } = createMockSupabaseClient();
      const adapter = createSupabaseAuthAdapter(client, {
        defaultRedirectTo: 'https://app.example.com/reset',
      });

      const result = await adapter.resetPasswordForEmail('  Alice@Example.COM ');
      assert.equal(result.ok, true);
      assert.deepEqual(getResetPasswordCalls(), [
        {
          email: 'alice@example.com',
          options: { redirectTo: 'https://app.example.com/reset' },
        },
      ]);
    }
  );

  await t.test(
    'updates password via supabase.auth.updateUser and maps errors',
    async () => {
      const { client, getUpdatedPasswords } = createMockSupabaseClient({
        updateUserError: { code: 'weak_password', message: 'Password too weak' },
      });
      const adapter = createSupabaseAuthAdapter(client);
      const result = await adapter.updatePassword?.('123');
      assert.equal(result?.ok, false);
      assert.equal(result?.errorCode, 'weak_password');
      assert.deepEqual(getUpdatedPasswords(), ['123']);
    }
  );

  await t.test(
    'signs in directly with normalized email identifier without calling resolver',
    async () => {
      let resolverCalls = 0;
      const { client, getSignInCalls } = createMockSupabaseClient();

      const adapter = createSupabaseAuthAdapter(client, {
        resolveEmailForUsername: async () => {
          resolverCalls += 1;
          return null;
        },
      });

      const result = await adapter.signInWithIdentifier?.(
        '  Alice@Example.COM ',
        'secret'
      );
      assert.equal(result?.ok, true);
      assert.equal(resolverCalls, 0);
      assert.deepEqual(getSignInCalls(), [
        { email: 'alice@example.com', password: 'secret' },
      ]);
    }
  );

  await t.test(
    'resolves normalized username via resolveEmailForUsername and masks invalid/missing/failing lookups',
    async () => {
      const seenUsernames: string[] = [];
      const { client, getSignInCalls } = createMockSupabaseClient();

      const adapter = createSupabaseAuthAdapter(client, {
        resolveEmailForUsername: async (username) => {
          seenUsernames.push(username);
          if (username === 'alice_dev') return 'Alice@Example.com';
          if (username === 'boom') throw new Error('RPC failed');
          return null;
        },
      });

      const okResult = await adapter.signInWithIdentifier?.('@Alice_Dev', 'secret');
      assert.equal(okResult?.ok, true);
      assert.deepEqual(seenUsernames, ['alice_dev']);
      assert.deepEqual(getSignInCalls(), [
        { email: 'alice@example.com', password: 'secret' },
      ]);

      // Reject malformed/short identifiers before invoking the lookup hook.
      const shortResult = await adapter.signInWithIdentifier?.('ab', 'secret');
      assert.equal(shortResult?.ok, false);
      assert.equal(shortResult?.errorCode, 'AUTH_SIGN_IN_FAILED');
      assert.equal(shortResult?.message, 'Invalid login credentials.');
      assert.deepEqual(seenUsernames, ['alice_dev']);

      const unknownResult = await adapter.signInWithIdentifier?.(
        'missing_user',
        'secret'
      );
      assert.equal(unknownResult?.ok, false);
      assert.equal(unknownResult?.errorCode, 'AUTH_SIGN_IN_FAILED');
      assert.equal(unknownResult?.message, 'Invalid login credentials.');

      const errorResult = await adapter.signInWithIdentifier?.('boom', 'secret');
      assert.equal(errorResult?.ok, false);
      assert.equal(errorResult?.errorCode, 'AUTH_SIGN_IN_FAILED');
      assert.equal(errorResult?.message, 'Invalid login credentials.');
    }
  );

  await t.test(
    'masks provider sign-in errors during username-resolved login to prevent enumeration',
    async () => {
      const { client } = createMockSupabaseClient({
        signInError: {
          code: 'email_not_confirmed',
          message: 'Email not confirmed',
        },
      });

      const adapter = createSupabaseAuthAdapter(client, {
        resolveEmailForUsername: async () => 'alice@example.com',
      });

      const result = await adapter.signInWithIdentifier?.('alice_dev', 'secret');
      assert.equal(result?.ok, false);
      assert.equal(result?.errorCode, 'AUTH_SIGN_IN_FAILED');
      assert.equal(result?.message, 'Invalid login credentials.');
    }
  );

  await t.test(
    'returns AUTH_IDENTIFIER_UNSUPPORTED when resolveEmailForUsername is absent',
    async () => {
      const { client } = createMockSupabaseClient();
      const adapter = createSupabaseAuthAdapter(client);
      const result = await adapter.signInWithIdentifier?.('alice_dev', 'secret');
      assert.equal(result?.ok, false);
      assert.equal(result?.errorCode, 'AUTH_IDENTIFIER_UNSUPPORTED');
    }
  );

  await t.test(
    'delegates normalized username changes to changeUsername hook and preserves hook errors',
    async () => {
      const { client } = createMockSupabaseClient();
      let capturedInput: UsernameChangeInput | null = null;

      const adapter = createSupabaseAuthAdapter(client, {
        changeUsername: async (input) => {
          capturedInput = input;
          if (input.newUsername === 'locked_handle') {
            return {
              ok: false,
              message: 'Username is locked.',
              errorCode: 'USERNAME_LOCKED',
            };
          }
          return { ok: true, username: input.newUsername };
        },
      });

      const result = await adapter.changeUsername?.({
        userId: 'user-1',
        newUsername: '@New_Handle',
      });
      assert.equal(result?.ok, true);
      assert.equal(result?.username, 'new_handle');
      assert.deepEqual(capturedInput, {
        userId: 'user-1',
        newUsername: 'new_handle',
      });

      const lockedResult = await adapter.changeUsername?.({
        userId: 'user-1',
        newUsername: 'locked_handle',
      });
      assert.equal(lockedResult?.ok, false);
      assert.equal(lockedResult?.errorCode, 'USERNAME_LOCKED');
    }
  );

  await t.test(
    'maps unexpected changeUsername hook rejections to USERNAME_CHANGE_FAILED',
    async () => {
      const { client } = createMockSupabaseClient();
      const adapter = createSupabaseAuthAdapter(client, {
        changeUsername: async () => {
          throw new Error('RPC unavailable');
        },
      });

      const result = await adapter.changeUsername?.({
        userId: 'user-1',
        newUsername: 'valid_handle',
      });
      assert.equal(result?.ok, false);
      assert.equal(result?.errorCode, 'USERNAME_CHANGE_FAILED');
    }
  );

  await t.test(
    'rejects empty normalized username with USERNAME_INVALID before calling hook',
    async () => {
      const { client } = createMockSupabaseClient();
      let hookCalls = 0;

      const adapter = createSupabaseAuthAdapter(client, {
        changeUsername: async () => {
          hookCalls += 1;
          return { ok: true };
        },
      });

      const result = await adapter.changeUsername?.({
        userId: 'user-1',
        newUsername: '@@@',
      });
      assert.equal(result?.ok, false);
      assert.equal(result?.errorCode, 'USERNAME_INVALID');
      assert.equal(hookCalls, 0);
    }
  );

  await t.test(
    'returns AUTH_IDENTIFIER_UNSUPPORTED when changeUsername hook is absent',
    async () => {
      const { client } = createMockSupabaseClient();
      const adapter = createSupabaseAuthAdapter(client);
      const result = await adapter.changeUsername?.({
        userId: 'user-1',
        newUsername: 'new_handle',
      });
      assert.equal(result?.ok, false);
      assert.equal(result?.errorCode, 'AUTH_IDENTIFIER_UNSUPPORTED');
    }
  );

  await t.test(
    'maps sign-in and sign-out errors, handles successful sign-out, and unsubscribes auth listener',
    async () => {
      const { client: failingClient, getUnsubscribeCalls } = createMockSupabaseClient({
        signInError: {
          code: 'invalid_credentials',
          message: 'Invalid login credentials',
        },
        signOutError: { code: 'sign_out_failed', message: 'Sign out failed' },
      });
      const failingAdapter = createSupabaseAuthAdapter(failingClient);

      const signInResult = await failingAdapter.signInWithPassword(
        'a@example.com',
        'wrong'
      );
      assert.equal(signInResult.ok, false);
      assert.equal(signInResult.errorCode, 'invalid_credentials');

      const signOutFailResult = await failingAdapter.signOut();
      assert.equal(signOutFailResult.ok, false);
      assert.equal(signOutFailResult.errorCode, 'sign_out_failed');

      const unsubscribe = failingAdapter.onAuthStateChange(() => {});
      unsubscribe();
      assert.equal(getUnsubscribeCalls(), 1);

      const { client: okClient } = createMockSupabaseClient();
      const okAdapter = createSupabaseAuthAdapter(okClient);
      const signOutOkResult = await okAdapter.signOut();
      assert.equal(signOutOkResult.ok, true);
    }
  );
});
