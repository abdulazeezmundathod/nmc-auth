import { BACKUP_ENVELOPE_FORMAT, BACKUP_ENVELOPE_VERSION, } from '../types/backup.js';
import { validateBackupEnvelope } from './schema.js';
const DEFAULT_PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
export class BackupCryptoError extends Error {
    errorCode;
    constructor(errorCode, message) {
        super(message);
        this.name = 'BackupCryptoError';
        this.errorCode = errorCode;
    }
}
function getSubtleCrypto() {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) {
        throw new BackupCryptoError('BACKUP_CORRUPT', 'Web Crypto subtle API is unavailable in this environment.');
    }
    return subtle;
}
function mapValidationErrorToCryptoCode(errorCode) {
    if (errorCode === 'BACKUP_UNSUPPORTED_VERSION') {
        return 'BACKUP_UNSUPPORTED_VERSION';
    }
    if (errorCode === 'BACKUP_PAYLOAD_INVALID') {
        return 'BACKUP_PAYLOAD_INVALID';
    }
    return 'BACKUP_CORRUPT';
}
function bytesToBase64(bytes) {
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...chunk);
    }
    return btoa(binary);
}
function base64ToBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}
function toArrayBuffer(bytes) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return copy.buffer;
}
function buildAad(appNamespace, version) {
    return new TextEncoder().encode(`${BACKUP_ENVELOPE_FORMAT}|v${version}|${appNamespace}`);
}
async function deriveAesKey(subtle, passphrase, salt, iterations) {
    const encoder = new TextEncoder();
    const keyMaterial = await subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt: toArrayBuffer(salt),
        iterations,
    }, keyMaterial, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptBackupPayload(options) {
    const appNamespace = options.appNamespace.trim();
    if (!appNamespace) {
        throw new BackupCryptoError('BACKUP_PAYLOAD_INVALID', 'Backup appNamespace must be a non-empty string.');
    }
    if (!options.passphrase) {
        throw new BackupCryptoError('BACKUP_PAYLOAD_INVALID', 'Backup passphrase must be a non-empty string.');
    }
    const subtle = getSubtleCrypto();
    const iterations = options.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
    const key = await deriveAesKey(subtle, options.passphrase, salt, iterations);
    const plaintext = new TextEncoder().encode(JSON.stringify(options.payload));
    const aad = buildAad(appNamespace, BACKUP_ENVELOPE_VERSION);
    const cipherBuffer = await subtle.encrypt({
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: toArrayBuffer(aad),
        tagLength: 128,
    }, key, toArrayBuffer(plaintext));
    const metadata = {
        createdAt: options.metadata?.createdAt ?? new Date().toISOString(),
        ...(typeof options.metadata?.itemCount === 'number'
            ? { itemCount: options.metadata.itemCount }
            : {}),
        ...(typeof options.metadata?.payloadVersion === 'number'
            ? { payloadVersion: options.metadata.payloadVersion }
            : {}),
    };
    return {
        format: BACKUP_ENVELOPE_FORMAT,
        version: BACKUP_ENVELOPE_VERSION,
        appNamespace,
        kdf: {
            algorithm: 'PBKDF2',
            hash: 'SHA-256',
            iterations,
            salt: bytesToBase64(salt),
        },
        cipher: {
            algorithm: 'AES-GCM',
            iv: bytesToBase64(iv),
            tagLength: 128,
        },
        ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
        metadata,
    };
}
export async function decryptBackupPayload(rawEnvelope, options) {
    if (!options.passphrase) {
        throw new BackupCryptoError('BACKUP_DECRYPT_FAILED', 'Passphrase is required to decrypt backup.');
    }
    const validation = validateBackupEnvelope(rawEnvelope, {
        expectedNamespace: options.appNamespace,
    });
    if (!validation.ok || !validation.envelope) {
        throw new BackupCryptoError(mapValidationErrorToCryptoCode(validation.errorCode), validation.message ?? 'Invalid backup envelope.');
    }
    const envelope = validation.envelope;
    if (envelope.kdf.algorithm !== 'PBKDF2') {
        throw new BackupCryptoError('BACKUP_UNSUPPORTED_VERSION', `Unsupported KDF algorithm for Web Crypto decryption: ${envelope.kdf.algorithm}`);
    }
    const subtle = getSubtleCrypto();
    const iterations = envelope.kdf.iterations ?? DEFAULT_PBKDF2_ITERATIONS;
    const hash = envelope.kdf.hash ?? 'SHA-256';
    if (hash !== 'SHA-256') {
        throw new BackupCryptoError('BACKUP_UNSUPPORTED_VERSION', `Unsupported PBKDF2 hash algorithm: ${hash}`);
    }
    let salt;
    let iv;
    let ciphertextBytes;
    try {
        salt = base64ToBytes(envelope.kdf.salt);
        iv = base64ToBytes(envelope.cipher.iv);
        ciphertextBytes = base64ToBytes(envelope.ciphertext);
    }
    catch {
        throw new BackupCryptoError('BACKUP_CORRUPT', 'Backup cryptographic fields contain invalid base64 data.');
    }
    const key = await deriveAesKey(subtle, options.passphrase, salt, iterations);
    const aad = buildAad(envelope.appNamespace, envelope.version);
    let decryptedBuffer;
    try {
        decryptedBuffer = await subtle.decrypt({
            name: 'AES-GCM',
            iv: toArrayBuffer(iv),
            additionalData: toArrayBuffer(aad),
            tagLength: envelope.cipher.tagLength ?? 128,
        }, key, toArrayBuffer(ciphertextBytes));
    }
    catch {
        throw new BackupCryptoError('BACKUP_DECRYPT_FAILED', 'Failed to decrypt backup. Check the passphrase or file integrity.');
    }
    let parsed;
    try {
        parsed = JSON.parse(new TextDecoder().decode(decryptedBuffer));
    }
    catch {
        throw new BackupCryptoError('BACKUP_PAYLOAD_INVALID', 'Decrypted backup payload is not valid JSON.');
    }
    if (typeof options.expectedPayloadVersion === 'number' &&
        envelope.metadata?.payloadVersion !== options.expectedPayloadVersion) {
        throw new BackupCryptoError('BACKUP_PAYLOAD_INVALID', 'Backup payload version does not match expectations.');
    }
    return parsed;
}
