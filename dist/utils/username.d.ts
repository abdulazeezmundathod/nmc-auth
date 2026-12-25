import type { UsernameValidationResult } from '../types.js';
export declare const DEFAULT_MIN_USERNAME_LENGTH = 3;
export declare const DEFAULT_MAX_USERNAME_LENGTH = 30;
export declare const RESERVED_USERNAMES: Set<string>;
/**
 * Normalizes a raw username string to lowercase allowed characters.
 */
export declare function normalizeUsername(value: string): string;
/**
 * Derives a normalized username candidate from the local part of an email address.
 */
export declare function deriveUsernameFromEmail(email: string): string;
/**
 * Validates username format and reserved names on the client before server verification.
 */
export declare function validateUsernameFormat(value: string, options?: {
    minLength?: number;
    maxLength?: number;
    reservedNames?: ReadonlySet<string> | readonly string[];
}): UsernameValidationResult;
//# sourceMappingURL=username.d.ts.map