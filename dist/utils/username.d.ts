import type { UsernameValidationResult } from '../types.js';
export declare const DEFAULT_MIN_USERNAME_LENGTH = 3;
export declare const DEFAULT_MAX_USERNAME_LENGTH = 30;
export declare const RESERVED_USERNAMES: Set<string>;
export declare function stripLeadingAt(value: string): string;
export declare function normalizeUsername(value: string): string;
export declare function deriveUsernameFromEmail(email: string): string;
export declare function validateUsernameFormat(value: string, options?: {
    minLength?: number;
    maxLength?: number;
    reservedNames?: ReadonlySet<string> | readonly string[];
}): UsernameValidationResult;
//# sourceMappingURL=username.d.ts.map