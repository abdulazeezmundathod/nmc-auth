import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BackupCryptoError,
  decryptBackupPayload,
  encryptBackupPayload,
} from './crypto.js';
import { restoreBackupEnvelope } from './restore.js';

test('encryptBackupPayload and decryptBackupPayload round-trip', async () => {
  const payload = { notes: ['one', 'two'], theme: 'dark' };
  const envelope = await encryptBackupPayload({
    appNamespace: 'nmc-app',
    passphrase: 'correct-horse-battery-staple',
    payload,
    iterations: 10_000,
    metadata: { itemCount: 2, payloadVersion: 1 },
  });

  const decrypted = await decryptBackupPayload<typeof payload>(envelope, {
    appNamespace: 'nmc-app',
    passphrase: 'correct-horse-battery-staple',
    expectedPayloadVersion: 1,
  });

  assert.deepEqual(decrypted, payload);
});

test('decryptBackupPayload rejects wrong passphrase and AAD tampering', async () => {
  const envelope = await encryptBackupPayload({
    appNamespace: 'nmc-app',
    passphrase: 'secret-passphrase',
    payload: { ok: true },
    iterations: 10_000,
  });

  await assert.rejects(
    () =>
      decryptBackupPayload(envelope, {
        appNamespace: 'nmc-app',
        passphrase: 'wrong-passphrase',
      }),
    (err: unknown) =>
      err instanceof BackupCryptoError && err.errorCode === 'BACKUP_DECRYPT_FAILED'
  );

  const tampered = { ...envelope, appNamespace: 'other-app' };
  await assert.rejects(
    () =>
      decryptBackupPayload(tampered, {
        appNamespace: 'other-app',
        passphrase: 'secret-passphrase',
      }),
    (err: unknown) =>
      err instanceof BackupCryptoError && err.errorCode === 'BACKUP_DECRYPT_FAILED'
  );
});

test('restoreBackupEnvelope rolls back snapshot when applyPayload fails', async () => {
  const envelope = await encryptBackupPayload({
    appNamespace: 'nmc-app',
    passphrase: 'secret-passphrase',
    payload: { items: [1, 2, 3] },
    iterations: 10_000,
  });

  let currentState = { items: [0] };

  const result = await restoreBackupEnvelope<{ items: number[] }, { items: number[] }>({
    rawInput: JSON.stringify(envelope),
    passphrase: 'secret-passphrase',
    mode: 'replace',
    appNamespace: 'nmc-app',
    createSafetySnapshot: () => ({ items: [...currentState.items] }),
    applyPayload: (payload) => {
      currentState = payload;
      throw new Error('Write failure');
    },
    rollbackSafetySnapshot: (snapshot) => {
      currentState = snapshot;
    },
  });

  assert.equal(result.ok, false);
  assert.equal(result.rolledBack, true);
  assert.equal(result.errorCode, 'BACKUP_PAYLOAD_INVALID');
  assert.deepEqual(currentState, { items: [0] });
});
