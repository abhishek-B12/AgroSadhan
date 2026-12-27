import { expect, test } from '@playwright/test';
import { ApiError } from '../src/lib/api-client';
import {
  inspectImageMagicBytes,
  parseVendorBlockedWriteError,
} from '../src/lib/vendor-normalizers';
import { createVendorProductSchema } from '../src/lib/validation/vendor';

test.describe('Vendor Helpers & Validation Unit Tests', () => {
  test('parseVendorBlockedWriteError classifies 403 unverified and generic forbidden cleanly', () => {
    expect(
      parseVendorBlockedWriteError(
        new ApiError(
          403,
          'Vendor account awaits municipal document verification',
        ),
      ),
    ).toEqual({
      blocked: true,
      reason: 'unverified',
      message: 'Vendor account awaits municipal document verification',
    });

    expect(
      parseVendorBlockedWriteError(
        new ApiError(403, 'You do not have permission to modify this product.'),
      ),
    ).toEqual({
      blocked: true,
      reason: 'forbidden',
      message: 'You do not have permission to modify this product.',
    });

    expect(
      parseVendorBlockedWriteError(new ApiError(404, 'Not found')),
    ).toBeNull();
  });

  test('inspectImageMagicBytes detects JPEG, PNG, WebP and rejects spoofed text', () => {
    expect(
      inspectImageMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])),
    ).toBe('image/jpeg');
    expect(
      inspectImageMagicBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])),
    ).toBe('image/png');
    expect(
      inspectImageMagicBytes(
        Buffer.from('524946460000000057454250', 'hex'),
      ),
    ).toBe('image/webp');
    expect(
      inspectImageMagicBytes(Buffer.from('not an image file', 'utf8')),
    ).toBeNull();
  });

  test('createVendorProductSchema mirrors DTO numeric and text bounds', () => {
    const schema = createVendorProductSchema({
      titleLength: 'bad title',
      descriptionLength: 'bad desc',
      categoryRequired: 'bad cat',
      unitRequired: 'bad unit',
      pricePositive: 'bad price',
      discountRange: 'bad discount',
      stockNonNegative: 'bad stock',
    });

    const valid = schema.safeParse({
      title: 'Manual Rotary Weeder',
      description: 'Durable steel mechanical weeder built for row crops.',
      categoryId: 1,
      unitId: 2,
      price: 1250.5,
      discountPercent: 10,
      stockQuantity: 15,
    });
    expect(valid.success).toBe(true);

    const invalidPrice = schema.safeParse({
      title: 'Manual Rotary Weeder',
      description: 'Durable steel mechanical weeder built for row crops.',
      categoryId: 1,
      unitId: 2,
      price: 10.123,
      discountPercent: 10,
      stockQuantity: 15,
    });
    expect(invalidPrice.success).toBe(false);
    if (!invalidPrice.success) {
      expect(invalidPrice.error.flatten().fieldErrors.price).toEqual([
        'bad price',
      ]);
    }
  });
});
