import { z } from 'zod';
import { normalizeDigits } from '../formatters';
import { EMAIL_MESSAGE, email as emailRule } from './rules';
import { SUPPORTED_CATEGORY_ICONS } from '../admin-normalizers';

const ICON_SET = new Set<string>(SUPPORTED_CATEGORY_ICONS);
const ICON_REGEX = /^[a-z0-9-]{2,40}$/;

export interface OfficerInviteValidationMessages {
  emailInvalid: string;
  municipalityRequired: string;
  postLength: string;
}

export interface OfficerInviteFormValues {
  email: string;
  municipalityId: number;
  officerPost: string;
}

export function createOfficerInviteSchema(msgs: OfficerInviteValidationMessages) {
  return z.object({
    email: emailRule.refine((v) => v.length > 0, { message: msgs.emailInvalid || EMAIL_MESSAGE }),
    municipalityId: z
      .number({ message: msgs.municipalityRequired })
      .int(msgs.municipalityRequired)
      .min(1, msgs.municipalityRequired),
    officerPost: z
      .string()
      .trim()
      .min(3, msgs.postLength)
      .max(100, msgs.postLength),
  });
}

export interface AdminCategoryValidationMessages {
  nameLength: string;
  descriptionMax: string;
  iconInvalid: string;
}

export interface AdminCategoryFormValues {
  name: string;
  description: string;
  icon: string;
}

export function createAdminCategorySchema(msgs: AdminCategoryValidationMessages) {
  return z.object({
    name: z.string().trim().min(2, msgs.nameLength).max(100, msgs.nameLength),
    description: z.string().trim().max(500, msgs.descriptionMax),
    icon: z
      .string()
      .trim()
      .refine(
        (val) => !val || (ICON_REGEX.test(val) && ICON_SET.has(val)),
        msgs.iconInvalid,
      ),
  });
}

export function createModerationReasonSchema(
  minLen: number,
  maxLen: number,
  message: string,
) {
  return z.object({
    reason: z.string().trim().min(minLen, message).max(maxLen, message),
  });
}

export interface AdminWardValidationMessages {
  municipalityRequired: string;
  wardRequired: string;
}

export function createAdminWardSchema(msgs: AdminWardValidationMessages) {
  return z.object({
    municipalityId: z
      .number({ message: msgs.municipalityRequired })
      .int(msgs.municipalityRequired)
      .min(1, msgs.municipalityRequired),
    wardId: z
      .number({ message: msgs.wardRequired })
      .int(msgs.wardRequired)
      .min(1, msgs.wardRequired),
  });
}

export function parseAdminPositiveId(raw: string): number | null {
  const clean = normalizeDigits(raw).trim();
  if (!/^\d+$/.test(clean)) return null;
  const num = Number.parseInt(clean, 10);
  return Number.isInteger(num) && num > 0 ? num : null;
}
