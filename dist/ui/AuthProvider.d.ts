import type { AuthActionResult, AuthProviderProps, AuthSession, AuthUser, NmcAuthConfig } from '../types.js';
export interface AuthContextValue {
    session: AuthSession | null;
    user: AuthUser | null;
    loading: boolean;
    config: NmcAuthConfig;
    signIn: (email: string, password: string) => Promise<AuthActionResult>;
    signUp: (email: string, password: string, metadata?: Record<string, unknown>) => Promise<AuthActionResult>;
    resetPassword: (email: string, redirectTo?: string) => Promise<AuthActionResult>;
    signOut: () => Promise<AuthActionResult>;
}
export declare function AuthProvider({ adapter, config, children }: AuthProviderProps): import("react").JSX.Element;
export declare function useAuth(): AuthContextValue;
//# sourceMappingURL=AuthProvider.d.ts.map