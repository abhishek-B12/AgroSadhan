import { z } from 'zod';
import { normalizeDigits } from '../formatters';
import { PAN_REGEX } from './rules';

function hasAtMostTwoDecimals(value: number): boolean {
  return Number.isFinite(value) && Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

export interface VendorProductValidationMessages {
  titleLength: string;
  descriptionLength: string;
  categoryRequired: string;
  unitRequired: string;
  pricePositive: string;
  discountRange: string;
  stockNonNegative: string;
}

export function createVendorProductSchema(
  messages: VendorProductValidationMessages,
) {
  return z.object({
    title: z
      .string()
      .trim()
      .min(3, messages.titleLength)
      .max(150, messages.titleLength),
    description: z
      .string()
      .trim()
      .min(10, messages.descriptionLength)
      .max(5000, messages.descriptionLength),
    categoryId: z
      .number({ message: messages.categoryRequired })
      .int(messages.categoryRequired)
      .min(1, messages.categoryRequired),
    unitId: z
      .number({ message: messages.unitRequired })
      .int(messages.unitRequired)
      .min(1, messages.unitRequired),
    price: z
      .number({ message: messages.pricePositive })
      .refine((v) => v > 0 && hasAtMostTwoDecimals(v), messages.pricePositive),
    discountPercent: z
      .number({ message: messages.discountRange })
      .refine(
        (v) => v >= 0 && v <= 100 && hasAtMostTwoDecimals(v),
        messages.discountRange,
      ),
    stockQuantity: z
      .number({ message: messages.stockNonNegative })
      .int(messages.stockNonNegative)
      .min(0, messages.stockNonNegative),
  });
}

export type VendorProductFormValues = z.infer<
  ReturnType<typeof createVendorProductSchema>
>;

export interface VendorProfileValidationMessages {
  businessNameLength: string;
  panInvalid: string;
  shopAddressLength: string;
  descriptionMax: string;
}

export function createVendorProfileSchema(
  messages: VendorProfileValidationMessages,
) {
  return z.object({
    businessName: z
      .string()
      .trim()
      .min(2, messages.businessNameLength)
      .max(100, messages.businessNameLength),
    panNumber: z
      .string()
      .transform((value) => normalizeDigits(value.trim()))
      .pipe(z.string().regex(PAN_REGEX, messages.panInvalid)),
    shopAddress: z
      .string()
      .trim()
      .min(3, messages.shopAddressLength)
      .max(255, messages.shopAddressLength),
    description: z
      .string()
      .trim()
      .max(1000, messages.descriptionMax)
      .optional(),
  });
}

export type VendorProfileFormValues = z.infer<
  ReturnType<typeof createVendorProfileSchema>
>;
