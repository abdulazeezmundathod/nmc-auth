export declare const BACKUP_ENVELOPE_FORMAT: 'nmc-auth-backup';
export declare const BACKUP_ENVELOPE_VERSION: 1;
export declare const DEFAULT_MAX_BACKUP_BYTES: number;
export type BackupKdfAlgorithm = 'PBKDF2' | 'scrypt';
export type BackupCipherAlgorithm = 'AES-GCM';
export type BackupRestoreMode = 'merge' | 'replace';
export interface BackupKdfParams {
    algorithm: BackupKdfAlgorithm;
    hash?: 'SHA-256' | 'SHA-512';
    iterations?: number;
    memoryCost?: number;
    blockSize?: number;
    parallelism?: number;
    salt: string;
}
export interface BackupCipherParams {
    algorithm: BackupCipherAlgorithm;
    iv: string;
    tagLength?: 128;
}
export interface BackupEnvelopeMetadata {
    createdAt: string;
    itemCount?: number;
    payloadVersion?: number;
}
export interface BackupEnvelope {
    format: typeof BACKUP_ENVELOPE_FORMAT;
    version: typeof BACKUP_ENVELOPE_VERSION;
    appNamespace: string;
    kdf: BackupKdfParams;
    cipher: BackupCipherParams;
    ciphertext: string;
    metadata?: BackupEnvelopeMetadata;
}
export interface BackupValidationResult {
    ok: boolean;
    errorCode?: 'BACKUP_TOO_LARGE' | 'BACKUP_CORRUPT' | 'BACKUP_UNSUPPORTED_VERSION' | 'BACKUP_PAYLOAD_INVALID';
    message?: string;
    envelope?: BackupEnvelope;
}
export interface BackupRestoreOptions<TSnapshot = unknown> {
    mode: BackupRestoreMode;
    appNamespace: string;
    maxBytes?: number;
    allowEmptyPayload?: boolean;
    createSafetySnapshot?: () => Promise<TSnapshot> | TSnapshot;
    rollbackSafetySnapshot?: (snapshot: TSnapshot) => Promise<void> | void;
}
export interface BackupRestoreResult {
    ok: boolean;
    mode: BackupRestoreMode;
    appliedCount?: number;
    rolledBack?: boolean;
    errorCode?: 'BACKUP_TOO_LARGE' | 'BACKUP_CORRUPT' | 'BACKUP_UNSUPPORTED_VERSION' | 'BACKUP_DECRYPT_FAILED' | 'BACKUP_PAYLOAD_INVALID';
    message?: string;
}
//# sourceMappingURL=backup.d.ts.map