import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_MAX_USERNAME_LENGTH,
  DEFAULT_MIN_USERNAME_LENGTH,
  deriveUsernameFromEmail,
  normalizeUsername,
  RESERVED_USERNAMES,
  stripLeadingAt,
  validateUsernameFormat,
} from './username.js';

describe('username utilities', () => {
  it('strips a single leading @ while preserving email addresses', () => {
    assert.equal(stripLeadingAt('@alice_dev'), 'alice_dev');
    assert.equal(stripLeadingAt('  @alice.dev  '), 'alice.dev');
    assert.equal(stripLeadingAt('alice@example.com'), 'alice@example.com');
  });

  it('normalizes usernames while preserving internal separators and edge bounds', () => {
    assert.equal(normalizeUsername('  Rahul.Dev_01  '), 'rahul.dev_01');
    assert.equal(normalizeUsername('__Admin__'), 'admin');
    assert.equal(normalizeUsername('.rahul-dev_'), 'rahul-dev');
    assert.equal(normalizeUsername('user!@#name'), 'username');
    assert.equal(normalizeUsername('  \t\n  '), '');
    assert.equal(normalizeUsername('...---___'), '');
  });

  it('strips ASCII control characters and whitespace during normalization', () => {
    assert.equal(normalizeUsername('\u0000rahul\u001f_dev\u007f'), 'rahul_dev');
    assert.equal(normalizeUsername('\u0007\u000b\u000c'), '');
  });

  it('normalizes NFKC compatibility characters before filtering', () => {
    assert.equal(normalizeUsername('Ｒａｈｕｌ_01'), 'rahul_01');
  });

  it('derives usernames from email local parts and enforces max length', () => {
    assert.equal(deriveUsernameFromEmail('Rahul.Dev@gmail.com'), 'rahul.dev');
    assert.equal(deriveUsernameFromEmail('rahul+news@gmail.com'), 'rahul');
    assert.equal(deriveUsernameFromEmail('..rahul_dev--@gmail.com'), 'rahul_dev');
    assert.equal(deriveUsernameFromEmail('admin@example.com'), 'admin');
    assert.equal(deriveUsernameFromEmail('invalid-email'), 'invalid-email');
    assert.equal(deriveUsernameFromEmail(''), '');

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

    // Verify all entries in RESERVED_USERNAMES are rejected as reserved.
    for (const reserved of RESERVED_USERNAMES) {
      const reservedResult = validateUsernameFormat(reserved);
      assert.equal(reservedResult.ok, false);
      assert.equal(reservedResult.reason, 'reserved');
    }

    const customArrayReserved = validateUsernameFormat('staff_handle', {
      reservedNames: ['Staff_Handle'],
    });
    assert.equal(customArrayReserved.ok, false);
    assert.equal(customArrayReserved.reason, 'reserved');

    const customSetReserved = validateUsernameFormat('ops_team', {
      reservedNames: new Set(['  OPS_TEAM  ']),
    });
    assert.equal(customSetReserved.ok, false);
    assert.equal(customSetReserved.reason, 'reserved');

    const customLengthResult = validateUsernameFormat('ab', {
      minLength: 2,
      maxLength: 5,
    });
    assert.equal(customLengthResult.ok, true);
    assert.equal(customLengthResult.normalized, 'ab');

    const tooLongResult = validateUsernameFormat(
      'a'.repeat(DEFAULT_MAX_USERNAME_LENGTH + 1)
    );
    assert.equal(tooLongResult.ok, false);
    assert.equal(tooLongResult.reason, 'invalid');

    const validResult = validateUsernameFormat('azeez_dev');
    assert.equal(validResult.ok, true);
    assert.equal(validResult.normalized, 'azeez_dev');
    assert.ok(DEFAULT_MIN_USERNAME_LENGTH >= 3);
  });
});
