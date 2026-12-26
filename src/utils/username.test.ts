import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_MAX_USERNAME_LENGTH,
  DEFAULT_MIN_USERNAME_LENGTH,
  deriveUsernameFromEmail,
  normalizeUsername,
  RESERVED_USERNAMES,
  validateUsernameFormat,
} from './username.js';

describe('username utilities', () => {
  it('normalizes usernames while preserving internal separators and edge bounds', () => {
    assert.equal(normalizeUsername('  Rahul.Dev_01  '), 'rahul.dev_01');
    assert.equal(normalizeUsername('__Admin__'), 'admin');
    assert.equal(normalizeUsername('.rahul-dev_'), 'rahul-dev');
    assert.equal(normalizeUsername('user!@#name'), 'username');
  });

  it('derives usernames from email local parts and enforces max length', () => {
    assert.equal(deriveUsernameFromEmail('Rahul.Dev@gmail.com'), 'rahul.dev');
    assert.equal(deriveUsernameFromEmail('rahul+news@gmail.com'), 'rahul');
    assert.equal(deriveUsernameFromEmail('..rahul_dev--@gmail.com'), 'rahul_dev');
    assert.equal(deriveUsernameFromEmail('invalid-email'), 'invalid-email');

    const longEmail = `${'a'.repeat(DEFAULT_MAX_USERNAME_LENGTH + 15)}@example.com`;
    assert.equal(
      deriveUsernameFromEmail(longEmail).length,
      DEFAULT_MAX_USERNAME_LENGTH
    );
  });

  it('validates length, alphanumeric edge bounds, and reserved names', () => {
    const shortResult = validateUsernameFormat('ab');
    assert.equal(shortResult.ok, false);
    assert.equal(shortResult.reason, 'invalid');

    const edgeOnlyResult = validateUsernameFormat('._-');
    assert.equal(edgeOnlyResult.ok, false);
    assert.equal(edgeOnlyResult.reason, 'invalid');

    const trimmedEdgeResult = validateUsernameFormat('.rahul_');
    assert.equal(trimmedEdgeResult.ok, true);
    assert.equal(trimmedEdgeResult.normalized, 'rahul');

    const reservedResult = validateUsernameFormat(
      Array.from(RESERVED_USERNAMES)[0] ?? 'admin'
    );
    assert.equal(reservedResult.ok, false);
    assert.equal(reservedResult.reason, 'reserved');

    const validResult = validateUsernameFormat('azeez_dev');
    assert.equal(validResult.ok, true);
    assert.equal(validResult.normalized, 'azeez_dev');
    assert.ok(DEFAULT_MIN_USERNAME_LENGTH >= 3);
  });
});