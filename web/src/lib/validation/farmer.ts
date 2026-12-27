import { z } from 'zod';
import { CITIZENSHIP_REGEX, PERSON_NAME_REGEX } from './rules';

export interface WardValidationMessages {
  municipalityRequired: string;
  wardRequired: string;
}

export function createWardFormSchema(messages: WardValidationMessages) {
  return z.object({
    municipalityId: z.number().int().min(1, messages.municipalityRequired),
    wardId: z.number().int().min(1, messages.wardRequired),
  });
}

export type WardFormValues = z.infer<ReturnType<typeof createWardFormSchema>>;

export interface ApplyValidationMessages {
  unitsInvalid: string;
  unitsExceeded: string;
  landAreaLength: string;
  remarksTooLong: string;
  citizenshipDocRequired: string;
  landDocRequired: string;
}

export function createApplyFormSchema(input: {
  maxUnits: number;
  messages: ApplyValidationMessages;
}) {
  return z.object({
    requestedUnits: z
      .number({ message: input.messages.unitsInvalid })
      .int(input.messages.unitsInvalid)
      .min(1, input.messages.unitsInvalid)
      .max(Math.max(1, input.maxUnits), input.messages.unitsExceeded),
    landArea: z
      .string()
      .trim()
      .min(3, input.messages.landAreaLength)
      .max(100, input.messages.landAreaLength),
    remarks: z
      .string()
      .trim()
      .max(500, input.messages.remarksTooLong)
      .optional(),
    citizenshipDocId: z
      .number()
      .int()
      .min(1, input.messages.citizenshipDocRequired),
    landCertificateDocId: z
      .number()
      .int()
      .min(1, input.messages.landDocRequired),
  });
}

export type ApplyFormValues = z.infer<ReturnType<typeof createApplyFormSchema>>;

export interface ProfileValidationMessages {
  nameInvalid: string;
  citizenshipInvalid: string;
}

export function createProfileFormSchema(messages: ProfileValidationMessages) {
  return z.object({
    name: z.string().trim().regex(PERSON_NAME_REGEX, messages.nameInvalid),
    citizenshipNumber: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || CITIZENSHIP_REGEX.test(value),
        messages.citizenshipInvalid,
      )
      .optional(),
  });
}

export type ProfileFormValues = z.infer<
  ReturnType<typeof createProfileFormSchema>
>;
