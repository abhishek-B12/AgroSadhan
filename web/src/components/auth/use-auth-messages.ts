'use client';

import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import type {
  FieldErrors,
  FieldValues,
  Path,
  UseFormSetError,
} from 'react-hook-form';
import { ApiError } from '@/lib/api-client';
import type { AuthValidationMessages } from '@/lib/validation/auth';
import type { AuthErrorItem, AuthErrorSummary } from './auth-shell';

export function useAuthValidationMessages(): AuthValidationMessages {
  const tVal = useTranslations('auth.validation');

  return useMemo(
    () => ({
      nameInvalid: tVal('nameInvalid'),
      emailInvalid: tVal('emailInvalid'),
      emailTooLong: tVal('emailTooLong'),
      phoneInvalid: tVal('phoneInvalid'),
      passwordInvalid: tVal('passwordInvalid'),
      confirmMismatch: tVal('confirmMismatch'),
      identifierRequired: tVal('identifierRequired'),
      identifierTooLong: tVal('identifierTooLong'),
      loginPasswordRequired: tVal('loginPasswordRequired'),
      loginPasswordTooLong: tVal('loginPasswordTooLong'),
      otpInvalid: tVal('otpInvalid'),
      citizenshipInvalid: tVal('citizenshipInvalid'),
      municipalityRequired: tVal('municipalityRequired'),
      wardRequired: tVal('wardRequired'),
      businessNameInvalid: tVal('businessNameInvalid'),
      panInvalid: tVal('panInvalid'),
      shopAddressInvalid: tVal('shopAddressInvalid'),
      vendorDescriptionTooLong: tVal('vendorDescriptionTooLong'),
      officerPostInvalid: tVal('officerPostInvalid'),
      inviteCodeInvalid: tVal('inviteCodeInvalid'),
    }),
    [tVal],
  );
}

export function extractFieldErrorItems<T extends FieldValues>(
  errors: FieldErrors<T>,
): AuthErrorItem[] {
  const items: AuthErrorItem[] = [];
  for (const [field, err] of Object.entries(errors)) {
    const message =
      err && typeof err === 'object' && 'message' in err
        ? err.message
        : undefined;
    if (typeof message === 'string' && message.length > 0) {
      items.push({ field, message });
    }
  }
  return items;
}

export function buildApiErrorSummary<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  allowedFields: ReadonlyArray<Path<T>>,
  fallbackMessage: string,
): { summary: AuthErrorSummary; retryAfter?: number; status?: number } {
  if (err instanceof ApiError) {
    const items: AuthErrorItem[] = [];
    if (err.fieldErrors) {
      for (const [field, messages] of Object.entries(err.fieldErrors)) {
        const first = messages?.[0];
        if (!first) {
          continue;
        }
        items.push({ field, message: first });
        if ((allowedFields as readonly string[]).includes(field)) {
          setError(field as Path<T>, { type: 'server', message: first });
        }
      }
    }
    return {
      summary: {
        message: err.message || fallbackMessage,
        items: items.length > 0 ? items : undefined,
      },
      retryAfter: err.retryAfter,
      status: err.status,
    };
  }

  return {
    summary: { message: fallbackMessage },
  };
}
