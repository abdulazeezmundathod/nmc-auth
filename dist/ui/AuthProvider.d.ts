import type { AnonymousSignInOptions, AuthActionResult, AuthProviderProps, AuthSession, AuthSignUpMetadata, AuthUser, ChangeEmailInput, ChangeEmailResult, ClaimAccountInput, ClaimAccountResult, NmcAuthConfig, UsernameChangeInput, UsernameChangeResult } from '../types.js';
export interface AuthContextValue {
    session: AuthSession | null;
    user: AuthUser | null;
    loading: boolean;
    config: NmcAuthConfig;
    signIn: (email: string, password: string) => Promise<AuthActionResult>;
    signInWithIdentifier: (identifier: string, password: string) => Promise<AuthActionResult>;
    signInAnonymously: (options?: AnonymousSignInOptions) => Promise<AuthActionResult>;
    claimAccount: (input: ClaimAccountInput) => Promise<ClaimAccountResult>;
    changeEmail: (input: ChangeEmailInput) => Promise<ChangeEmailResult>;
    signUp: (email: string, password: string, metadata?: AuthSignUpMetadata) => Promise<AuthActionResult>;
    resetPassword: (email: string, redirectTo?: string) => Promise<AuthActionResult>;
    changeUsername: (input: UsernameChangeInput) => Promise<UsernameChangeResult>;
    refreshSession: () => Promise<AuthSession | null>;
    signOut: () => Promise<AuthActionResult>;
}
export declare function AuthProvider({ adapter, config, children }: AuthProviderProps): import("react").JSX.Element;
export declare function useAuth(): AuthContextValue;
//# sourceMappingURL=AuthProvider.d.ts.map