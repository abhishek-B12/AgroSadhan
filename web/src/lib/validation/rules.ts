import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { z } from 'zod';
import { normalizeDigits } from '../formatters';

// Shared AgroSadhan Validation Rules mirrored from API src/common/validators/rules.ts
export const PERSON_NAME_REGEX = /^[\p{L}][\p{L}\p{M} .'-]{1,99}$/u;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const PHONE_REGEX = /^[0-9]{10}$/;
export const PAN_REGEX = /^[0-9]{9}$/;
export const CITIZENSHIP_REGEX = /^[\p{Nd}/-]{5,30}$/u;
export const OTP_REGEX = /^[0-9]{6}$/;

export const PERSON_NAME_MESSAGE =
  'Name must be 2 to 100 letters and may include spaces, periods, apostrophes, or hyphens';
export const EMAIL_MESSAGE = 'Please enter a valid email address';
export const PASSWORD_MESSAGE =
  'Password must be 8 to 72 characters with at least one letter and one digit';
export const PHONE_MESSAGE = 'Phone number must be a 10-digit number';
export const PAN_MESSAGE = 'PAN number must be a 9-digit number';
export const CITIZENSHIP_MESSAGE =
  'Citizenship number must be 5 to 30 characters using only digits, hyphens, or slashes';
export const OTP_MESSAGE = 'OTP must be a 6-digit number';

export const personName = z
  .string()
  .trim()
  .regex(PERSON_NAME_REGEX, PERSON_NAME_MESSAGE);

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(100, EMAIL_MESSAGE)
  .email(EMAIL_MESSAGE);

export const phone = z
  .string()
  .transform((value) => normalizeDigits(value.trim()))
  .pipe(z.string().regex(PHONE_REGEX, PHONE_MESSAGE));

export const password = z.string().regex(PASSWORD_REGEX, PASSWORD_MESSAGE);

export const otp = z
  .string()
  .transform((value) => normalizeDigits(value.trim()))
  .pipe(z.string().regex(OTP_REGEX, OTP_MESSAGE));

export const pan = z
  .string()
  .transform((value) => normalizeDigits(value.trim()))
  .pipe(z.string().regex(PAN_REGEX, PAN_MESSAGE));

export const citizenship = z
  .string()
  .trim()
  .regex(CITIZENSHIP_REGEX, CITIZENSHIP_MESSAGE);

export type PasswordRequirement = 'length' | 'letter' | 'digit';
export type PasswordStrengthLevel = 'weak' | 'fair' | 'strong';

export interface PasswordStrengthResult {
  level: PasswordStrengthLevel;
  missing: PasswordRequirement[];
}

export function passwordStrength(value: string): PasswordStrengthResult {
  const missing: PasswordRequirement[] = [];

  if (value.length < 8 || value.length > 72) {
    missing.push('length');
  }
  if (!/[A-Za-z]/.test(value)) {
    missing.push('letter');
  }
  if (!/\d/.test(value)) {
    missing.push('digit');
  }

  if (missing.length > 0) {
    return { level: 'weak', missing };
  }

  const hasUpperAndLower = /[a-z]/.test(value) && /[A-Z]/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);

  if (value.length >= 12 && (hasUpperAndLower || hasSymbol)) {
    return { level: 'strong', missing: [] };
  }

  return { level: 'fair', missing: [] };
}

export function mapApiErrors<T extends FieldValues>(
  fieldErrors: Record<string, string[]> | undefined,
  setError: UseFormSetError<T>,
): void {
  if (!fieldErrors) {
    return;
  }

  for (const [field, messages] of Object.entries(fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      setError(field as Path<T>, {
        type: 'server',
        message: messages[0],
      });
    }
  }
}
