export function validatePasswordInput({ password, confirmPassword, minPasswordLength, requireConfirmPassword = false, currentPassword, disallowSameAsCurrent = false, }) {
    if (password.length < minPasswordLength) {
        return {
            ok: false,
            message: `Password must be at least ${minPasswordLength} characters.`,
        };
    }
    if (requireConfirmPassword && password !== (confirmPassword ?? '')) {
        return {
            ok: false,
            message: 'Passwords do not match.',
        };
    }
    if (disallowSameAsCurrent &&
        currentPassword !== undefined &&
        currentPassword.length > 0 &&
        password === currentPassword) {
        return {
            ok: false,
            message: 'New password must be different from your current password.',
        };
    }
    return { ok: true };
}
