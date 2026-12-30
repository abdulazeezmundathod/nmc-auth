import { type BackupValidationResult } from '../types/backup.js';
export declare function validateBackupRawSize(byteLength: number, maxBytes?: number): BackupValidationResult;
export declare function validateBackupEnvelope(rawInput: unknown, options?: {
    expectedNamespace?: string;
    maxBytes?: number;
}): BackupValidationResult;
//# sourceMappingURL=schema.d.ts.map