export { createSupabaseAuthAdapter } from './adapters/supabase.js';
export {
  AuthProvider,
  ForgotPasswordForm,
  LoginForm,
  RegisterForm,
  useAuth,
  type AuthContextValue,
} from './ui/index.js';
export {
  DEFAULT_MAX_USERNAME_LENGTH,
  DEFAULT_MIN_USERNAME_LENGTH,
  RESERVED_USERNAMES,
  deriveUsernameFromEmail,
  normalizeUsername,
  validateUsernameFormat,
} from './utils/username.js';
export type {
  AuthActionResult,
  AuthAdapter,
  AuthErrorCode,
  AuthFeatureFlags,
  AuthProviderProps,
  AuthSession,
  AuthSignUpMetadata,
  AuthUser,
  AuthViewMode,
  ForgotPasswordFormProps,
  LoginFormProps,
  NmcAuthConfig,
  ProfileFallbackRecord,
  RegisterFormProps,
  SupabaseAuthAdapterOptions,
  UsernameAvailabilityReason,
  UsernameAvailabilityResult,
  UsernameChangeAuditEntry,
  UsernameValidationResult,
} from './types.js';
