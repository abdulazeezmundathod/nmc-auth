import { type BackupEnvelope, type BackupEnvelopeMetadata } from '../types/backup.js';
export type BackupCryptoErrorCode = 'BACKUP_CORRUPT' | 'BACKUP_UNSUPPORTED_VERSION' | 'BACKUP_DECRYPT_FAILED' | 'BACKUP_PAYLOAD_INVALID';
export declare class BackupCryptoError extends Error {
    readonly errorCode: BackupCryptoErrorCode;
    constructor(errorCode: BackupCryptoErrorCode, message: string);
}
export interface EncryptBackupOptions {
    appNamespace: string;
    passphrase: string;
    payload: unknown;
    iterations?: number;
    metadata?: Omit<BackupEnvelopeMetadata, 'createdAt'> & {
        createdAt?: string;
    };
}
export interface DecryptBackupOptions {
    appNamespace: string;
    passphrase: string;
    expectedPayloadVersion?: number;
}
export declare function encryptBackupPayload(options: EncryptBackupOptions): Promise<BackupEnvelope>;
export declare function decryptBackupPayload<TPayload = unknown>(rawEnvelope: unknown, options: DecryptBackupOptions): Promise<TPayload>;
//# sourceMappingURL=crypto.d.ts.map