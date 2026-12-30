import type { AuthActionResult } from './auth.js';
export type ClaimAccountStrategy = 'link' | 'replace';
export interface AnonymousSignInOptions {
    metadata?: Record<string, unknown>;
}
export interface ClaimAccountInput {
    email: string;
    password: string;
    displayName?: string;
    username?: string;
    strategy?: ClaimAccountStrategy;
}
export interface ClaimAccountResult extends AuthActionResult {
    requiresVerification?: boolean;
    pendingEmail?: string | null;
    userId?: string;
}
export interface ChangeEmailInput {
    newEmail: string;
    currentPassword?: string;
    redirectTo?: string;
}
export interface ChangeEmailResult extends AuthActionResult {
    pendingEmail?: string | null;
    requiresDualConfirmation?: boolean;
}
//# sourceMappingURL=claim.d.ts.map