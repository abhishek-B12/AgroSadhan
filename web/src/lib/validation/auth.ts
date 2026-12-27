import { z } from 'zod';
import { normalizeDigits } from '@/lib/formatters';
import {
  CITIZENSHIP_MESSAGE,
  CITIZENSHIP_REGEX,
  OTP_MESSAGE,
  OTP_REGEX,
  PAN_MESSAGE,
  PAN_REGEX,
  PASSWORD_MESSAGE,
  PASSWORD_REGEX,
  PERSON_NAME_MESSAGE,
  PERSON_NAME_REGEX,
  PHONE_MESSAGE,
  PHONE_REGEX,
} from './rules';

export const DEMO_INBOX_OPEN_EVENT = 'ag:demo-inbox-open';

export interface AuthValidationMessages {
  nameInvalid: string;
  emailInvalid: string;
  emailTooLong: string;
  phoneInvalid: string;
  passwordInvalid: string;
  confirmMismatch: string;
  identifierRequired: string;
  identifierTooLong: string;
  loginPasswordRequired: string;
  loginPasswordTooLong: string;
  otpInvalid: string;
  citizenshipInvalid: string;
  municipalityRequired: string;
  wardRequired: string;
  businessNameInvalid: string;
  panInvalid: string;
  shopAddressInvalid: string;
  vendorDescriptionTooLong: string;
  officerPostInvalid: string;
  inviteCodeInvalid: string;
}

export const DEFAULT_AUTH_MESSAGES: AuthValidationMessages = {
  nameInvalid: PERSON_NAME_MESSAGE,
  emailInvalid: 'Enter a valid email address.',
  emailTooLong: 'Email address cannot exceed 100 characters.',
  phoneInvalid: PHONE_MESSAGE,
  passwordInvalid: PASSWORD_MESSAGE,
  confirmMismatch: 'Passwords do not match.',
  identifierRequired: 'Enter your email address or 10-digit phone number.',
  identifierTooLong: 'Email or phone cannot exceed 100 characters.',
  loginPasswordRequired: 'Enter your password.',
  loginPasswordTooLong: 'Password cannot exceed 72 characters.',
  otpInvalid: OTP_MESSAGE,
  citizenshipInvalid: CITIZENSHIP_MESSAGE,
  municipalityRequired: 'Select a municipality.',
  wardRequired: 'Select a ward.',
  businessNameInvalid: 'Business name must be between 2 and 100 characters.',
  panInvalid: PAN_MESSAGE,
  shopAddressInvalid: 'Shop address must be between 3 and 255 characters.',
  vendorDescriptionTooLong: 'Description cannot exceed 1000 characters.',
  officerPostInvalid: 'Officer post must be between 3 and 100 characters.',
  inviteCodeInvalid: 'Enter a valid invite code (up to 64 characters).',
};

function normalizedPhoneField(message: string) {
  return z
    .string()
    .transform((val) => normalizeDigits(val.trim()))
    .refine((val) => PHONE_REGEX.test(val), message);
}

function normalizedOtpField(message: string) {
  return z
    .string()
    .transform((val) => normalizeDigits(val.trim()))
    .refine((val) => OTP_REGEX.test(val), message);
}

function normalizedPanField(message: string) {
  return z
    .string()
    .transform((val) => normalizeDigits(val.trim()))
    .refine((val) => PAN_REGEX.test(val), message);
}

function personNameField(message: string) {
  return z
    .string()
    .trim()
    .refine((val) => PERSON_NAME_REGEX.test(val), message);
}

function emailField(msgs: AuthValidationMessages) {
  return z
    .string()
    .trim()
    .toLowerCase()
    .max(100, msgs.emailTooLong)
    .email(msgs.emailInvalid);
}

function positiveIntSelectField(message: string) {
  return z.coerce.number({ message }).int(message).positive(message);
}

export function createLoginSchema(msgs: AuthValidationMessages) {
  return z.object({
    identifier: z
      .string()
      .transform((val) => {
        const trimmed = val.trim();
        if (!trimmed) {
          return '';
        }
        return trimmed.includes('@')
          ? trimmed.toLowerCase()
          : normalizeDigits(trimmed);
      })
      .refine((val) => val.length >= 1, msgs.identifierRequired)
      .refine((val) => val.length <= 100, msgs.identifierTooLong),
    password: z
      .string()
      .min(1, msgs.loginPasswordRequired)
      .max(72, msgs.loginPasswordTooLong),
  });
}

export function createRegisterFarmerSchema(msgs: AuthValidationMessages) {
  return z
    .object({
      name: personNameField(msgs.nameInvalid),
      email: emailField(msgs),
      phone: normalizedPhoneField(msgs.phoneInvalid),
      citizenshipNumber: z
        .string()
        .trim()
        .refine((val) => CITIZENSHIP_REGEX.test(val), msgs.citizenshipInvalid),
      municipalityId: positiveIntSelectField(msgs.municipalityRequired),
      wardId: positiveIntSelectField(msgs.wardRequired),
      password: z
        .string()
        .refine((val) => PASSWORD_REGEX.test(val), msgs.passwordInvalid),
      confirmPassword: z.string(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: msgs.confirmMismatch,
      path: ['confirmPassword'],
    });
}

export function createRegisterVendorSchema(msgs: AuthValidationMessages) {
  return z
    .object({
      name: personNameField(msgs.nameInvalid),
      email: emailField(msgs),
      phone: normalizedPhoneField(msgs.phoneInvalid),
      citizenshipNumber: z
        .string()
        .trim()
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined))
        .refine(
          (val) => val === undefined || CITIZENSHIP_REGEX.test(val),
          msgs.citizenshipInvalid,
        ),
      businessName: z
        .string()
        .trim()
        .min(2, msgs.businessNameInvalid)
        .max(100, msgs.businessNameInvalid),
      panNumber: normalizedPanField(msgs.panInvalid),
      shopAddress: z
        .string()
        .trim()
        .min(3, msgs.shopAddressInvalid)
        .max(255, msgs.shopAddressInvalid),
      vendorDescription: z
        .string()
        .trim()
        .max(1000, msgs.vendorDescriptionTooLong)
        .optional()
        .transform((val) => (val && val.length > 0 ? val : undefined)),
      municipalityId: positiveIntSelectField(msgs.municipalityRequired),
      wardId: positiveIntSelectField(msgs.wardRequired),
      password: z
        .string()
        .refine((val) => PASSWORD_REGEX.test(val), msgs.passwordInvalid),
      confirmPassword: z.string(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: msgs.confirmMismatch,
      path: ['confirmPassword'],
    });
}

export function createVerifyOtpSchema(msgs: AuthValidationMessages) {
  return z.object({
    phone: normalizedPhoneField(msgs.phoneInvalid),
    token: normalizedOtpField(msgs.otpInvalid),
  });
}

export function createForgotPasswordSchema(msgs: AuthValidationMessages) {
  return z.object({
    phone: normalizedPhoneField(msgs.phoneInvalid),
  });
}

export function createResetPasswordSchema(msgs: AuthValidationMessages) {
  return z
    .object({
      phone: normalizedPhoneField(msgs.phoneInvalid),
      token: normalizedOtpField(msgs.otpInvalid),
      newPassword: z
        .string()
        .refine((val) => PASSWORD_REGEX.test(val), msgs.passwordInvalid),
      confirmPassword: z.string(),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: msgs.confirmMismatch,
      path: ['confirmPassword'],
    });
}

export function createOfficerRegisterSchema(msgs: AuthValidationMessages) {
  return z
    .object({
      name: personNameField(msgs.nameInvalid),
      email: emailField(msgs),
      phone: normalizedPhoneField(msgs.phoneInvalid),
      officerPost: z
        .string()
        .trim()
        .min(3, msgs.officerPostInvalid)
        .max(100, msgs.officerPostInvalid),
      municipalityId: positiveIntSelectField(msgs.municipalityRequired),
      wardId: positiveIntSelectField(msgs.wardRequired),
      inviteCode: z
        .string()
        .trim()
        .transform((val) => val.toUpperCase())
        .refine(
          (val) => val.length >= 1 && val.length <= 64,
          msgs.inviteCodeInvalid,
        ),
      password: z
        .string()
        .refine((val) => PASSWORD_REGEX.test(val), msgs.passwordInvalid),
      confirmPassword: z.string(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: msgs.confirmMismatch,
      path: ['confirmPassword'],
    });
}

export const loginSchema = createLoginSchema(DEFAULT_AUTH_MESSAGES);
export const registerFarmerSchema = createRegisterFarmerSchema(
  DEFAULT_AUTH_MESSAGES,
);
export const registerVendorSchema = createRegisterVendorSchema(
  DEFAULT_AUTH_MESSAGES,
);
export const verifyOtpSchema = createVerifyOtpSchema(DEFAULT_AUTH_MESSAGES);
export const forgotPasswordSchema = createForgotPasswordSchema(
  DEFAULT_AUTH_MESSAGES,
);
export const resetPasswordSchema = createResetPasswordSchema(
  DEFAULT_AUTH_MESSAGES,
);
export const officerRegisterSchema = createOfficerRegisterSchema(
  DEFAULT_AUTH_MESSAGES,
);
