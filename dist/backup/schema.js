// src/backup/schema.ts
import { BACKUP_ENVELOPE_FORMAT, BACKUP_ENVELOPE_VERSION, DEFAULT_MAX_BACKUP_BYTES, } from '../types/backup.js';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
function isPlainRecord(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}
function hasForbiddenKey(value, seen = new WeakSet()) {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    if (seen.has(value)) {
        return false;
    }
    seen.add(value);
    if (Array.isArray(value)) {
        return value.some((item) => hasForbiddenKey(item, seen));
    }
    for (const key of Object.keys(value)) {
        if (FORBIDDEN_KEYS.has(key)) {
            return true;
        }
        if (hasForbiddenKey(value[key], seen)) {
            return true;
        }
    }
    return false;
}
function isBase64String(value) {
    if (typeof value !== 'string' || value.length === 0 || value.length % 4 !== 0) {
        return false;
    }
    return BASE64_PATTERN.test(value);
}
export function validateBackupRawSize(byteLength, maxBytes = DEFAULT_MAX_BACKUP_BYTES) {
    if (!Number.isFinite(byteLength) || byteLength <= 0) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Backup file is empty or has an invalid size.',
        };
    }
    if (byteLength > maxBytes) {
        return {
            ok: false,
            errorCode: 'BACKUP_TOO_LARGE',
            message: 'Backup file exceeds the maximum allowed size.',
        };
    }
    return { ok: true };
}
export function validateBackupEnvelope(rawInput, options) {
    if (typeof rawInput === 'string') {
        const byteLength = new TextEncoder().encode(rawInput).byteLength;
        const sizeCheck = validateBackupRawSize(byteLength, options?.maxBytes);
        if (!sizeCheck.ok) {
            return sizeCheck;
        }
        try {
            rawInput = JSON.parse(rawInput);
        }
        catch {
            return {
                ok: false,
                errorCode: 'BACKUP_CORRUPT',
                message: 'Backup file is not valid JSON.',
            };
        }
    }
    if (!isPlainRecord(rawInput) || hasForbiddenKey(rawInput)) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Backup envelope structure is invalid.',
        };
    }
    const { format, version, appNamespace, kdf, cipher, ciphertext, metadata } = rawInput;
    if (format !== BACKUP_ENVELOPE_FORMAT) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Unrecognized backup format.',
        };
    }
    if (typeof version !== 'number' || !Number.isInteger(version)) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Backup version is missing or invalid.',
        };
    }
    if (version !== BACKUP_ENVELOPE_VERSION) {
        return {
            ok: false,
            errorCode: 'BACKUP_UNSUPPORTED_VERSION',
            message: 'Unsupported backup envelope version.',
        };
    }
    if (typeof appNamespace !== 'string' || appNamespace.trim().length === 0) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Backup namespace is missing.',
        };
    }
    if (options?.expectedNamespace && appNamespace !== options.expectedNamespace) {
        return {
            ok: false,
            errorCode: 'BACKUP_PAYLOAD_INVALID',
            message: 'Backup namespace does not match the active application.',
        };
    }
    if (!isPlainRecord(kdf) || !isBase64String(kdf.salt)) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Backup KDF parameters are invalid.',
        };
    }
    if (kdf.algorithm !== 'PBKDF2' && kdf.algorithm !== 'scrypt') {
        return {
            ok: false,
            errorCode: 'BACKUP_UNSUPPORTED_VERSION',
            message: 'Unsupported backup KDF algorithm.',
        };
    }
    if (!isPlainRecord(cipher) ||
        cipher.algorithm !== 'AES-GCM' ||
        !isBase64String(cipher.iv)) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Backup cipher parameters are invalid.',
        };
    }
    if (!isBase64String(ciphertext)) {
        return {
            ok: false,
            errorCode: 'BACKUP_CORRUPT',
            message: 'Backup ciphertext is missing or malformed.',
        };
    }
    if (metadata !== undefined) {
        if (!isPlainRecord(metadata) || typeof metadata.createdAt !== 'string') {
            return {
                ok: false,
                errorCode: 'BACKUP_PAYLOAD_INVALID',
                message: 'Backup metadata is invalid.',
            };
        }
    }
    return {
        ok: true,
        envelope: rawInput,
    };
}
