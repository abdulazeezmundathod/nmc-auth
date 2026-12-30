import type { ReactNode } from 'react';
import type { AnonymousSignInOptions, ChangeEmailInput, ChangeEmailResult, ClaimAccountInput, ClaimAccountResult } from './claim.js';
export type AuthViewMode = 'login' | 'register' | 'forgot-password' | 'update-password';
export type PasswordUpdateMode = 'change' | 'recovery';
export type AuthReturnContext = 'authenticated' | 'unauthenticated';
export interface AuthReturnState {
    context: AuthReturnContext;
    isAuthenticated: boolean;
    session: AuthSession | null;
}
export type UsernameAvailabilityReason = 'taken' | 'reserved' | 'invalid' | 'unavailable';
export type AuthErrorCode = 'AUTH_NOT_CONFIGURED' | 'AUTH_IDENTIFIER_UNSUPPORTED' | 'AUTH_SIGN_IN_FAILED' | 'AUTH_SIGN_UP_FAILED' | 'AUTH_RESET_FAILED' | 'AUTH_UPDATE_PASSWORD_FAILED' | 'AUTH_SIGN_OUT_FAILED' | 'AUTH_RATE_LIMITED' | 'EMAIL_EXISTS' | 'CLAIM_CONFLICT' | 'USERNAME_INVALID' | 'USERNAME_TAKEN' | 'USERNAME_LOCKED' | 'USERNAME_COOLDOWN' | 'USERNAME_CHANGE_FAILED' | 'BACKUP_TOO_LARGE' | 'BACKUP_CORRUPT' | 'BACKUP_UNSUPPORTED_VERSION' | 'BACKUP_DECRYPT_FAILED' | 'BACKUP_PAYLOAD_INVALID' | (string & {});
export interface UsernameValidationResult {
    ok: boolean;
    normalized: string;
    reason?: 'invalid' | 'reserved';
    message?: string;
}
export interface UsernameAvailabilityResult {
    available: boolean;
    normalized: string;
    suggestions?: string[];
    reason?: UsernameAvailabilityReason;
    message?: string;
}
export interface UsernameChangeAuditEntry {
    userId: string;
    oldUsername: string | null;
    newUsername: string;
    changedAt: string;
    changedBy?: string | null;
}
export interface UsernameChangeInput {
    userId: string;
    newUsername: string;
    currentPassword?: string;
}
export interface UsernameChangeResult extends AuthActionResult {
    username?: string | null;
}
export interface AuthUser {
    id: string;
    displayName?: string | null;
    email: string | null;
    pendingEmail?: string | null;
    username?: string | null;
    isAnonymous?: boolean;
    role?: string;
    metadata?: Record<string, unknown>;
}
export interface AuthSession {
    accessToken: string;
    refreshToken?: string;
    expiresAt?: number;
    user: AuthUser;
}
export interface AuthActionResult {
    ok: boolean;
    message?: string;
    errorCode?: AuthErrorCode;
    retryAfterSeconds?: number;
}
export interface AuthSignUpMetadata {
    display_name?: string;
    username?: string;
    [key: string]: unknown;
}
export interface ProfileFallbackRecord {
    display_name?: string | null;
    username?: string | null;
    pending_email?: string | null;
}
export interface SupabaseAuthAdapterOptions {
    defaultRedirectTo?: string;
    resolveProfileFallback?: (userId: string) => Promise<ProfileFallbackRecord | null>;
    resolveEmailForUsername?: (username: string) => Promise<string | null>;
    changeUsername?: (input: UsernameChangeInput) => Promise<UsernameChangeResult>;
}
export interface LoginFormProps {
    onSubmit: (values: {
        identifier: string;
        password: string;
    }) => Promise<AuthActionResult> | AuthActionResult;
    identifierLabel?: string;
    identifierPlaceholder?: string;
    onSwitchToRegister?: () => void;
    onSwitchToForgotPassword?: () => void;
    onContinueAsGuest?: () => Promise<AuthActionResult | void> | AuthActionResult | void;
    guestLabel?: string;
    isSubmitting?: boolean;
    isGuestSubmitting?: boolean;
    className?: string;
}
export interface RegisterFormProps {
    onSubmit: (values: {
        displayName: string;
        username?: string;
        email: string;
        password: string;
    }) => Promise<AuthActionResult> | AuthActionResult;
    onCheckUsername?: (username: string) => Promise<UsernameAvailabilityResult>;
    onSwitchToLogin?: () => void;
    isSubmitting?: boolean;
    minPasswordLength?: number;
    requireUsername?: boolean;
    showUsernameField?: boolean;
    showConfirmPassword?: boolean;
    requireConfirmPassword?: boolean;
    autoDeriveUsernameFromEmail?: boolean;
    usernameCheckDebounceMs?: number;
    className?: string;
}
export interface ForgotPasswordFormProps {
    onSubmit: (values: {
        email: string;
    }) => Promise<AuthActionResult> | AuthActionResult;
    onReturn?: (state: AuthReturnState) => void;
    returnLabel?: string;
    defaultEmail?: string;
    isSubmitting?: boolean;
    className?: string;
}
export interface UpdatePasswordFormProps {
    mode?: PasswordUpdateMode;
    requireCurrentPassword?: boolean;
    onSubmit: (values: {
        currentPassword?: string;
        newPassword: string;
    }) => Promise<AuthActionResult> | AuthActionResult;
    onForgotPassword?: () => void;
    onReturn?: (state: AuthReturnState) => void;
    returnLabel?: string;
    isSubmitting?: boolean;
    minPasswordLength?: number;
    className?: string;
}
export interface ChangeEmailFormProps {
    currentEmail?: string | null;
    pendingEmail?: string | null;
    onSubmit: (values: ChangeEmailInput) => Promise<ChangeEmailResult> | ChangeEmailResult;
    onCancel?: () => void;
    isSubmitting?: boolean;
    className?: string;
}
export interface ClaimAccountFormProps {
    onSubmit: (values: ClaimAccountInput) => Promise<ClaimAccountResult> | ClaimAccountResult;
    onSwitchToLogin?: () => void;
    requireUsername?: boolean;
    showDisplayNameField?: boolean;
    minPasswordLength?: number;
    isSubmitting?: boolean;
    className?: string;
}
export interface AuthFeatureFlags {
    allowRegister: boolean;
    allowForgotPassword: boolean;
    requireUsername?: boolean;
}
export interface NmcAuthConfig {
    storageNamespace: string;
    roles?: string[];
    routes?: {
        login?: string;
        register?: string;
        forgotPassword?: string;
        updatePassword?: string;
        afterLogin?: string;
    };
    passwordResetRedirectTo?: string;
    features: AuthFeatureFlags;
}
export interface AuthProviderProps {
    adapter: AuthAdapter;
    config: NmcAuthConfig;
    children: ReactNode;
}
export interface AuthAdapter {
    getSession(): Promise<AuthSession | null>;
    refreshSession?(): Promise<AuthSession | null>;
    onAuthStateChange(callback: (session: AuthSession | null) => void): () => void;
    signInWithPassword(email: string, password: string): Promise<AuthActionResult>;
    signInWithIdentifier?(identifier: string, password: string): Promise<AuthActionResult>;
    signInAnonymously?(options?: AnonymousSignInOptions): Promise<AuthActionResult>;
    claimAccount?(input: ClaimAccountInput): Promise<ClaimAccountResult>;
    changeEmail?(input: ChangeEmailInput): Promise<ChangeEmailResult>;
    signUpWithPassword(email: string, password: string, metadata?: AuthSignUpMetadata): Promise<AuthActionResult>;
    resetPasswordForEmail(email: string, redirectTo?: string): Promise<AuthActionResult>;
    updatePassword?(newPassword: string): Promise<AuthActionResult>;
    changeUsername?(input: UsernameChangeInput): Promise<UsernameChangeResult>;
    signOut(): Promise<AuthActionResult>;
}
//# sourceMappingURL=auth.d.ts.map