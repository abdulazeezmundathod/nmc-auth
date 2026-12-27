import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validatePasswordInput } from './passwordValidation.js';

describe('validatePasswordInput', () => {
  it('enforces minimum password length', () => {
    const result = validatePasswordInput({
      password: '123',
      minPasswordLength: 6,
    });
    assert.equal(result.ok, false);
    assert.match(result.message ?? '', /at least 6 characters/);
  });

  it('rejects mismatched confirmation passwords when required', () => {
    const result = validatePasswordInput({
      password: 'secret-password-1',
      confirmPassword: 'secret-password-2',
      minPasswordLength: 6,
      requireConfirmPassword: true,
    });
    assert.equal(result.ok, false);
    assert.equal(result.message, 'Passwords do not match.');
  });

  it('rejects new password matching current password when disallowed', () => {
    const result = validatePasswordInput({
      currentPassword: 'same-password-1',
      password: 'same-password-1',
      confirmPassword: 'same-password-1',
      minPasswordLength: 6,
      requireConfirmPassword: true,
      disallowSameAsCurrent: true,
    });
    assert.equal(result.ok, false);
    assert.match(result.message ?? '', /different from your current password/);
  });

  it('accepts valid passwords with matching confirmation', () => {
    const result = validatePasswordInput({
      currentPassword: 'old-password-1',
      password: 'new-password-1',
      confirmPassword: 'new-password-1',
      minPasswordLength: 8,
      requireConfirmPassword: true,
      disallowSameAsCurrent: true,
    });
    assert.equal(result.ok, true);
  });
});
