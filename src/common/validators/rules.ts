import { BadRequestException, ValidationError } from '@nestjs/common';

// AgroSadhan Shared Validation Rules & Plain Error Messages
export const PERSON_NAME_REGEX = /^[\p{L}][\p{L}\p{M} .'-]{1,99}$/u;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;
export const PHONE_REGEX = /^[0-9]{10}$/;
export const PAN_REGEX = /^[0-9]{9}$/;
export const CITIZENSHIP_REGEX = /^[\p{Nd}/-]{5,30}$/u;
export const OTP_REGEX = /^[0-9]{6}$/;

export const PERSON_NAME_MESSAGE =
  'Name must be 2 to 100 letters and may include spaces, periods, apostrophes, or hyphens';
export const PASSWORD_MESSAGE =
  'Password must be 8 to 72 characters with at least one letter and one digit';
export const PHONE_MESSAGE = 'Phone number must be a 10-digit number';
export const PAN_MESSAGE = 'PAN number must be a 9-digit number';
export const CITIZENSHIP_MESSAGE =
  'Citizenship number must be 5 to 30 characters using only digits, hyphens, or slashes';
export const OTP_MESSAGE = 'OTP must be a 6-digit number';

function flattenValidationErrors(
  validationErrors: ValidationError[],
  parentPath = '',
  errors: Record<string, string[]> = {},
): Record<string, string[]> {
  for (const err of validationErrors) {
    const field = parentPath ? `${parentPath}.${err.property}` : err.property;
    if (err.constraints) {
      const messages = Object.values(err.constraints);
      if (messages.length > 0) {
        errors[field] = errors[field]
          ? [...errors[field], ...messages]
          : messages;
      }
    }
    if (err.children && err.children.length > 0) {
      flattenValidationErrors(err.children, field, errors);
    }
  }
  return errors;
}

export function validationExceptionFactory(
  validationErrors: ValidationError[],
): BadRequestException {
  const errors = flattenValidationErrors(validationErrors);
  return new BadRequestException({
    message: 'Validation failed',
    error: 'Validation Failed',
    errors,
  });
}
