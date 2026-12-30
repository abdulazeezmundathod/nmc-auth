import { type BackupRestoreMode, type BackupRestoreOptions, type BackupRestoreResult } from '../types/backup.js';
export interface RestoreBackupPipelineOptions<TPayload, TSnapshot = unknown> extends BackupRestoreOptions<TSnapshot> {
    rawInput: unknown;
    passphrase: string;
    expectedPayloadVersion?: number;
    applyPayload: (payload: TPayload, mode: BackupRestoreMode) => Promise<number | void> | number | void;
}
export declare function restoreBackupEnvelope<TPayload = unknown, TSnapshot = unknown>(options: RestoreBackupPipelineOptions<TPayload, TSnapshot>): Promise<BackupRestoreResult>;
//# sourceMappingURL=restore.d.ts.map