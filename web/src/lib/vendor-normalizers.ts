import { ApiError } from './api-client';
import { toNumber } from './numbers';
import type {
  VendorDashboardData,
  VendorProduct,
  VendorWriteBlockedState,
} from './types/vendor';

export const VENDOR_UNVERIFIED_MESSAGE =
  'Vendor account awaits municipal document verification';

export function normalizeVendorProduct(raw: VendorProduct): VendorProduct {
  return {
    ...raw,
    price: toNumber(raw.price),
    discountPercent: toNumber(raw.discountPercent),
    stockQuantity: toNumber(raw.stockQuantity),
    isFlagged: Boolean(raw.isFlagged),
    flagReason: raw.flagReason ?? null,
    flaggedAt: raw.flaggedAt ?? null,
    hiddenFromBuyers: raw.hiddenFromBuyers,
  };
}

export function normalizeVendorDashboard(
  raw: VendorDashboardData,
): VendorDashboardData {
  return {
    vendorProfile: raw.vendorProfile,
    stats: {
      totalProducts: toNumber(raw.stats?.totalProducts),
      inStockProducts: toNumber(raw.stats?.inStockProducts),
      outOfStockProducts: toNumber(raw.stats?.outOfStockProducts),
      lowStockAlertCount: toNumber(raw.stats?.lowStockAlertCount),
    },
    lowStockItems: (raw.lowStockItems ?? []).map((item) => ({
      ...item,
      stockQuantity: toNumber(item.stockQuantity),
      price: toNumber(item.price),
    })),
    categoriesSummary: (raw.categoriesSummary ?? []).map((item) => ({
      ...item,
      productCount: toNumber(item.productCount),
    })),
    recentProducts: (raw.recentProducts ?? []).map(normalizeVendorProduct),
  };
}

export function parseVendorBlockedWriteError(
  error: unknown,
): VendorWriteBlockedState | null {
  if (!(error instanceof ApiError) || error.status !== 403) {
    return null;
  }
  const lower = error.message.toLowerCase();
  const isUnverified =
    lower.includes('verification') || lower.includes('document');
  return {
    blocked: true,
    reason: isUnverified ? 'unverified' : 'forbidden',
    message: error.message,
  };
}

/**
 * Inspects the first magic bytes of an ArrayBuffer/Uint8Array for JPEG, PNG, or WebP.
 */
export function inspectImageMagicBytes(
  input: ArrayBuffer | Uint8Array,
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}
