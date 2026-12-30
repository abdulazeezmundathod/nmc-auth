import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  ChangeEmailFormProps,
  ClaimAccountFormProps,
  LoginFormProps,
} from '../types.js';
import { ChangeEmailForm } from './ChangeEmailForm.js';
import { ClaimAccountForm } from './ClaimAccountForm.js';
import { LoginForm } from './LoginForm.js';

test('UI form components export callable React components with expected props contracts', () => {
  assert.equal(typeof LoginForm, 'function');
  assert.equal(typeof ChangeEmailForm, 'function');
  assert.equal(typeof ClaimAccountForm, 'function');

  const loginProps: LoginFormProps = {
    onSubmit: async () => ({ ok: true }),
    onContinueAsGuest: async () => ({ ok: true }),
    guestLabel: 'Continue as guest',
  };
  assert.equal(loginProps.guestLabel, 'Continue as guest');

  const emailProps: ChangeEmailFormProps = {
    currentEmail: 'old@example.com',
    pendingEmail: 'pending@example.com',
    onSubmit: async () => ({ ok: true, pendingEmail: 'new@example.com' }),
  };
  assert.equal(emailProps.currentEmail, 'old@example.com');

  const claimProps: ClaimAccountFormProps = {
    requireUsername: true,
    onSubmit: async () => ({
      ok: false,
      errorCode: 'CLAIM_CONFLICT',
      message: 'Account already exists.',
    }),
  };
  assert.equal(claimProps.requireUsername, true);
});
