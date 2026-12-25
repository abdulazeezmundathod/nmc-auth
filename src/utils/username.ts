import type { UsernameValidationResult } from '../types.js';

export const DEFAULT_MIN_USERNAME_LENGTH = 3;
export const DEFAULT_MAX_USERNAME_LENGTH = 30;

export const RESERVED_USERNAMES = new Set<string>([
  'admin',
  'administrator',
  'api',
  'auth',
  'blog',
  'help',
  'login',
  'logout',
  'mod',
  'moderator',
  'nmc',
  'owner',
  'profile',
  'register',
  'root',
  'settings',
  'signup',
  'support',
  'system',
  'user',
  'username',
]);

/**
 * Normalizes a raw username string to lowercase allowed characters.
 */
export function normalizeUsername(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .replace(/^[._-]+|[._-]+$/g, '');
}

/**
 * Derives a normalized username candidate from the local part of an email address.
 */
export function deriveUsernameFromEmail(email: string): string {
  const localPart = email.split('@')[0] ?? '';
  const sanitized = normalizeUsername(localPart);
  return sanitized.slice(0, DEFAULT_MAX_USERNAME_LENGTH);
}

/**
 * Validates username format and reserved names on the client before server verification.
 */
export function validateUsernameFormat(
  value: string,
  options?: {
    minLength?: number;
    maxLength?: number;
    reservedNames?: ReadonlySet<string> | readonly string[];
  }
): UsernameValidationResult {
  const minLength = options?.minLength ?? DEFAULT_MIN_USERNAME_LENGTH;
  const maxLength = options?.maxLength ?? DEFAULT_MAX_USERNAME_LENGTH;
  const normalized = normalizeUsername(value);

  if (!normalized) {
    return {
      ok: false,
      normalized,
      reason: 'invalid',
      message: 'Username can only contain letters, numbers, dots, underscores, or hyphens.',
    };
  }

  if (normalized.length < minLength) {
    return {
      ok: false,
      normalized,
      reason: 'invalid',
      message: `Username must be at least ${minLength} characters.`,
    };
  }

  if (normalized.length > maxLength) {
    return {
      ok: false,
      normalized,
      reason: 'invalid',
      message: `Username must be at most ${maxLength} characters.`,
    };
  }

  if (!/^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/.test(normalized)) {
    return {
      ok: false,
      normalized,
      reason: 'invalid',
      message: 'Username must start and end with a letter or number.',
    };
  }

  const reservedSet =
    options?.reservedNames instanceof Set
      ? options.reservedNames
      : options?.reservedNames
        ? new Set(Array.from(options.reservedNames, (name) => name.toLowerCase()))
        : RESERVED_USERNAMES;

  if (reservedSet.has(normalized)) {
    return {
      ok: false,
      normalized,
      reason: 'reserved',
      message: 'This username is reserved. Please choose another.',
    };
  }

  return { ok: true, normalized };
}