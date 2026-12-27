export interface PasswordValidationInput {
    password: string;
    confirmPassword?: string;
    minPasswordLength: number;
    requireConfirmPassword?: boolean;
    currentPassword?: string;
    disallowSameAsCurrent?: boolean;
}
export interface PasswordValidationResult {
    ok: boolean;
    message?: string;
}
export declare function validatePasswordInput({ password, confirmPassword, minPasswordLength, requireConfirmPassword, currentPassword, disallowSameAsCurrent, }: PasswordValidationInput): PasswordValidationResult;
//# sourceMappingURL=passwordValidation.d.ts.map