// src/backup/schema.test.ts
import assert from 'node:assert/strict';
import { BACKUP_ENVELOPE_FORMAT, BACKUP_ENVELOPE_VERSION } from '../types/backup.js';
import { validateBackupEnvelope, validateBackupRawSize } from './schema.js';

function createValidEnvelope() {
  return {
    format: BACKUP_ENVELOPE_FORMAT,
    version: BACKUP_ENVELOPE_VERSION,
    appNamespace: 'nmc-app',
    kdf: {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations: 600_000,
      salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
    },
    cipher: {
      algorithm: 'AES-GCM',
      iv: 'AAAAAAAAAAAAAAA=',
      tagLength: 128,
    },
    ciphertext: 'AQIDBA==',
    metadata: {
      createdAt: '2026-12-30T00:00:00.000Z',
      itemCount: 3,
    },
  };
}

assert.equal(validateBackupRawSize(1024).ok, true);
assert.equal(validateBackupRawSize(0).errorCode, 'BACKUP_CORRUPT');
assert.equal(validateBackupRawSize(10_000_000, 1024).errorCode, 'BACKUP_TOO_LARGE');

const valid = validateBackupEnvelope(createValidEnvelope(), {
  expectedNamespace: 'nmc-app',
});
assert.equal(valid.ok, true);

const namespaceMismatch = validateBackupEnvelope(createValidEnvelope(), {
  expectedNamespace: 'other-app',
});
assert.equal(namespaceMismatch.ok, false);
assert.equal(namespaceMismatch.errorCode, 'BACKUP_PAYLOAD_INVALID');

const unsupportedVersion = validateBackupEnvelope({
  ...createValidEnvelope(),
  version: 2,
});
assert.equal(unsupportedVersion.errorCode, 'BACKUP_UNSUPPORTED_VERSION');

const corruptJson = validateBackupEnvelope('{not-json');
assert.equal(corruptJson.errorCode, 'BACKUP_CORRUPT');

const prototypePollutionPayload = JSON.parse(
  '{"format":"nmc-auth-backup","version":1,"appNamespace":"nmc-app","kdf":{"algorithm":"PBKDF2","salt":"AAAAAAAAAAAAAAAAAAAAAA=="},"cipher":{"algorithm":"AES-GCM","iv":"AAAAAAAAAAAAAAA="},"ciphertext":"AQIDBA==","__proto__":{"polluted":true}}'
);
const protoCheck = validateBackupEnvelope(prototypePollutionPayload);
assert.equal(protoCheck.ok, false);
assert.equal(protoCheck.errorCode, 'BACKUP_CORRUPT');
