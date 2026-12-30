import {
  DEFAULT_MAX_BACKUP_BYTES,
  type BackupRestoreMode,
  type BackupRestoreOptions,
  type BackupRestoreResult,
} from '../types/backup.js';
import { BackupCryptoError, decryptBackupPayload } from './crypto.js';
import { validateBackupEnvelope, validateBackupRawSize } from './schema.js';

export interface RestoreBackupPipelineOptions<
  TPayload,
  TSnapshot = unknown,
> extends BackupRestoreOptions<TSnapshot> {
  rawInput: unknown;
  passphrase: string;
  expectedPayloadVersion?: number;
  applyPayload: (
    payload: TPayload,
    mode: BackupRestoreMode
  ) => Promise<number | void> | number | void;
}

export async function restoreBackupEnvelope<TPayload = unknown, TSnapshot = unknown>(
  options: RestoreBackupPipelineOptions<TPayload, TSnapshot>
): Promise<BackupRestoreResult> {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BACKUP_BYTES;

  if (typeof options.rawInput === 'string') {
    const byteLength = new TextEncoder().encode(options.rawInput).byteLength;
    const sizeCheck = validateBackupRawSize(byteLength, maxBytes);
    if (!sizeCheck.ok) {
      return {
        ok: false,
        mode: options.mode,
        errorCode: sizeCheck.errorCode as BackupRestoreResult['errorCode'],
        message: sizeCheck.message,
      };
    }
  }

  const envelopeCheck = validateBackupEnvelope(options.rawInput, {
    expectedNamespace: options.appNamespace,
    maxBytes,
  });
  if (!envelopeCheck.ok || !envelopeCheck.envelope) {
    return {
      ok: false,
      mode: options.mode,
      errorCode: envelopeCheck.errorCode as BackupRestoreResult['errorCode'],
      message: envelopeCheck.message ?? 'Invalid backup envelope.',
    };
  }

  let payload: TPayload;
  try {
    // Decrypt and parse before touching any active application state.
    payload = await decryptBackupPayload<TPayload>(envelopeCheck.envelope, {
      appNamespace: options.appNamespace,
      passphrase: options.passphrase,
      expectedPayloadVersion: options.expectedPayloadVersion,
    });
  } catch (error) {
    if (error instanceof BackupCryptoError) {
      return {
        ok: false,
        mode: options.mode,
        errorCode: error.errorCode,
        message: error.message,
      };
    }
    return {
      ok: false,
      mode: options.mode,
      errorCode: 'BACKUP_DECRYPT_FAILED',
      message: 'Failed to decrypt backup payload.',
    };
  }

  const isEmptyObject =
    typeof payload === 'object' &&
    payload !== null &&
    !Array.isArray(payload) &&
    Object.keys(payload).length === 0;

  if (
    (payload === null || payload === undefined || isEmptyObject) &&
    !options.allowEmptyPayload
  ) {
    return {
      ok: false,
      mode: options.mode,
      errorCode: 'BACKUP_PAYLOAD_INVALID',
      message: 'Backup payload is empty.',
    };
  }

  let snapshot: TSnapshot | undefined;
  let hasSnapshot = false;
  if (options.createSafetySnapshot) {
    snapshot = await options.createSafetySnapshot();
    hasSnapshot = true;
  }

  try {
    const applied = await options.applyPayload(payload, options.mode);
    return {
      ok: true,
      mode: options.mode,
      appliedCount: typeof applied === 'number' ? applied : undefined,
    };
  } catch (error) {
    let rolledBack = false;
    if (hasSnapshot && options.rollbackSafetySnapshot) {
      try {
        await options.rollbackSafetySnapshot(snapshot as TSnapshot);
        rolledBack = true;
      } catch {
        rolledBack = false;
      }
    }

    return {
      ok: false,
      mode: options.mode,
      rolledBack,
      errorCode: 'BACKUP_PAYLOAD_INVALID',
      message:
        error instanceof Error
          ? error.message
          : 'Failed to apply restored backup payload.',
    };
  }
}
