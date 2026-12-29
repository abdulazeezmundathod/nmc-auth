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

// Strip ASCII control characters (0x00-0x1F, 0x7F) and whitespace without control-char regexes.
function stripControlAndWhitespace(value: string): string {
  let result = '';

  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      continue;
    }

    const char = value[i] ?? '';
    if (/\s/u.test(char)) {
      continue;
    }

    result += char;
  }

  return result;
}

// Strip a single leading '@' for handle-style inputs without affecting email addresses.
export function stripLeadingAt(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith('@') ? trimmed.slice(1).trim() : trimmed;
}

// Normalize casing, NFKC compatibility forms, control/whitespace characters, and edge punctuation.
export function normalizeUsername(value: string): string {
  const cleaned = stripControlAndWhitespace(
    value.normalize('NFKC').trim().toLowerCase()
  );

  return cleaned.replace(/[^a-z0-9._-]+/g, '').replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

// Derive a candidate username from the email local part while preserving internal separators.
export function deriveUsernameFromEmail(email: string): string {
  const localPart = (email.split('@')[0] ?? '').split('+')[0] ?? '';
  return normalizeUsername(localPart).slice(0, DEFAULT_MAX_USERNAME_LENGTH);
}

// Validate normalized username length, alphanumeric edge bounds, and reserved name constraints.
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
      message: 'Username must start and end with a letter or number.',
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

  const reservedSet = options?.reservedNames
    ? new Set(Array.from(options.reservedNames, (name) => name.trim().toLowerCase()))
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
