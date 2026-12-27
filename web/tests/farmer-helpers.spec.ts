import { expect, test } from '@playwright/test';
import { evaluateClaimReadiness } from '../src/lib/claim-readiness';
import {
  formatNotificationText,
  getNotificationHref,
} from '../src/lib/notifications';
import enMessages from '../messages/en.json';
import type { CatalogScheme } from '../src/lib/catalog';
import type { FarmerClaim, UserDocument } from '../src/lib/types/farmer';
import type { SessionUser } from '../src/lib/types/session';

const BASE_SCHEME: CatalogScheme = {
  id: 10,
  title: 'Solar Pump Grant',
  description: 'Grant scheme',
  municipalityId: 1,
  wardId: 2,
  categoryId: 3,
  unitId: 1,
  subsidyPercentage: 40,
  maxAmount: 2000,
  standardPrice: 3600,
  totalQuota: 20,
  remainingQuota: 10,
  perFarmerLimit: 2,
  fiscalYear: '2082/83',
  deadline: '2027-01-01T00:00:00.000Z',
  status: 'ACTIVE',
  createdAt: '2026-12-01T00:00:00.000Z',
  municipality: { id: 1, name: 'Bharatpur Metropolitan City', code: 'BMC' },
  ward: { id: 2, wardNumber: 2 },
  category: { id: 3, name: 'Irrigation', slug: 'irrigation' },
  unit: { id: 1, code: 'BAG', name: 'Bag', symbol: 'bag' },
  officer: null,
};

const BASE_FARMER: SessionUser = {
  id: 4,
  name: 'Ram Bahadur Thapa',
  email: 'farmer@agrosadhan.com',
  phone: '9800000001',
  role: 'FARMER',
  isVerified: true,
  verificationStatus: 'VERIFIED',
  wardId: 2,
  ward: {
    id: 2,
    wardNumber: 2,
    municipality: {
      id: 1,
      name: 'Bharatpur Metropolitan City',
      code: 'BMC',
      district: 'Chitwan',
    },
  },
};

const BASE_DOCS: UserDocument[] = [
  {
    id: 11,
    type: 'CITIZENSHIP',
    originalName: 'citizen.pdf',
    sizeBytes: 1024,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 12,
    type: 'LAND_CERTIFICATE',
    originalName: 'lalpurja.png',
    sizeBytes: 2048,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
];

test.describe('Farmer readiness and notification helpers', () => {
  test('evaluateClaimReadiness enforces all 10 rules cleanly', () => {
    const ready = evaluateClaimReadiness({
      profile: BASE_FARMER,
      scheme: BASE_SCHEME,
      documents: BASE_DOCS,
      claims: [],
      nowMs: Date.parse('2026-12-15T00:00:00.000Z'),
    });
    expect(ready.allPassed).toBe(true);
    expect(ready.allowedMaxUnits).toBe(2);
    expect(ready.defaultCitizenshipDocId).toBe(11);
    expect(ready.defaultLandDocId).toBe(12);

    const existingClaim: FarmerClaim = {
      id: 99,
      schemeId: BASE_SCHEME.id,
      farmerId: BASE_FARMER.id,
      requestedUnits: 2,
      citizenshipDocId: 11,
      landCertificateDocId: 12,
      citizenshipDoc: 'citizen.pdf',
      landCertificateDoc: 'lalpurja.png',
      landArea: '5 Kattha',
      status: 'PENDING',
      rejectionReason: null,
      remarks: null,
      appliedDate: '2026-12-15T00:00:00.000Z',
      verifiedAt: null,
      scheme: {
        ...BASE_SCHEME,
      },
    };

    const blocked = evaluateClaimReadiness({
      profile: {
        ...BASE_FARMER,
        verificationStatus: 'PENDING_VERIFICATION',
        wardId: 9,
        ward: {
          id: 9,
          wardNumber: 5,
          municipality: {
            id: 2,
            name: 'Kathmandu Metropolitan City',
            code: 'KMC',
            district: 'Kathmandu',
          },
        },
      },
      scheme: { ...BASE_SCHEME, remainingQuota: 0, status: 'CLOSED' },
      documents: [],
      claims: [existingClaim],
      nowMs: Date.parse('2028-01-01T00:00:00.000Z'),
    });

    expect(blocked.allPassed).toBe(false);
    expect(blocked.checks.filter((c) => !c.passed).map((c) => c.id)).toEqual([
      'accountVerified',
      'municipalityMatch',
      'wardMatch',
      'schemeActive',
      'deadlineValid',
      'quotaRemaining',
      'allowanceRemaining',
      'citizenshipDoc',
      'landDoc',
    ]);
  });

  test('formatNotificationText maps known keys and shields unknown params', () => {
    const tTemplates = (
      key: string,
      values?: Record<string, string | number>,
    ) => {
      const tpl =
        enMessages.notifications.templates[
          key as keyof typeof enMessages.notifications.templates
        ];
      if (!tpl) return key;
      return tpl.replace(/\{(\w+)\}/g, (_, k: string) =>
        String(values?.[k] ?? ''),
      );
    };

    const unknown = formatNotificationText(
      'unlisted_future_event',
      { secretToken: 'SHOULD_NEVER_LEAK', count: 42 },
      'en',
      tTemplates,
    );
    expect(unknown).toBe(enMessages.notifications.templates.unknown);
    expect(unknown).not.toContain('SHOULD_NEVER_LEAK');

    expect(getNotificationHref('claim_approved', 'FARMER')).toBe(
      '/farmer/claims',
    );
    expect(getNotificationHref('account_verified', 'FARMER')).toBe('/farmer');
    expect(getNotificationHref('ward_changed', 'FARMER')).toBe('/farmer');
    expect(getNotificationHref('product_flagged', 'VENDOR')).toBe(
      '/vendor/products',
    );
    expect(getNotificationHref('product_unflagged', 'VENDOR')).toBe(
      '/vendor/products',
    );
    expect(getNotificationHref('officer_invite', 'ADMIN')).toBeNull();
  });
});
