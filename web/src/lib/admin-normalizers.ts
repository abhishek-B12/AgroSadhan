import { toNumber } from './numbers';
import type {
  AdminCategory,
  AdminModerationProduct,
  AdminOfficerInvite,
  AdminOfficerItem,
  AdminRemoveFlaggedResult,
  AdminRevokeResult,
  AdminSetWardResult,
} from './types/admin';

export {
  mergeAdminUsersDirectory,
  mergeAdminVendorsDirectory,
} from './admin-directory-merge';

export const SUPPORTED_CATEGORY_ICONS = [
  'sprout',
  'tractor',
  'wrench',
  'shovel',
  'flask-conical',
  'leaf',
  'droplets',
  'wheat',
  'sun',
  'package',
] as const;

export function generateCategorySlugPreview(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '';
  const hasAscii = /[a-z]/i.test(trimmed);
  const ascii = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (hasAscii && ascii.length > 0) {
    return ascii;
  }
  return 'category-xxxxxx';
}

export function normalizeAdminProduct(
  raw: AdminModerationProduct,
): AdminModerationProduct {
  return {
    ...raw,
    price: toNumber(raw.price),
    discountPercent: toNumber(raw.discountPercent),
    stockQuantity: toNumber(raw.stockQuantity),
  };
}

export function normalizeAdminOfficer(
  raw: AdminOfficerItem,
): AdminOfficerItem {
  return {
    ...raw,
    wardNumber: raw.wardNumber === null ? null : toNumber(raw.wardNumber),
  };
}

export function normalizeAdminInvite(
  raw: AdminOfficerInvite,
): AdminOfficerInvite {
  return { ...raw };
}

export function normalizeAdminCategory(raw: AdminCategory): AdminCategory {
  return {
    ...raw,
    description: raw.description ?? null,
    icon: raw.icon ?? null,
  };
}

export function normalizeAdminSetWardResult(
  raw: AdminSetWardResult,
): AdminSetWardResult {
  return {
    ...raw,
    wardId: toNumber(raw.wardId),
    cancelledClaims: toNumber(raw.cancelledClaims),
  };
}

export function normalizeAdminRevokeResult(
  raw: AdminRevokeResult,
): AdminRevokeResult {
  return {
    ...raw,
    cancelledClaims: toNumber(raw.cancelledClaims),
  };
}

export function normalizeAdminRemoveFlaggedResult(
  raw: AdminRemoveFlaggedResult,
): AdminRemoveFlaggedResult {
  return {
    ...raw,
    deletedCount: toNumber(raw.deletedCount),
  };
}
