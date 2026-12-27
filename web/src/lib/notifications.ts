import { formatLocaleNumber, type AppLocale } from './formatters';
import type { NotificationParamValue } from './types/farmer';
import type { UserRole } from './types/session';

export type NotificationTranslator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

function readStr(
  params: Record<string, NotificationParamValue> | null,
  key: string,
  fallback = '',
): string {
  const val = params?.[key];
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed || fallback;
  }
  if (typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  return fallback;
}

function readNum(
  params: Record<string, NotificationParamValue> | null,
  key: string,
  fallback = 0,
): number {
  const val = params?.[key];
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  if (typeof val === 'string') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

/**
 * Maps an IN_APP notification templateKey and stored JSON params into a localized sentence
 * using explicit ICU template keys without exposing raw parameter objects.
 */
export function formatNotificationText(
  templateKey: string,
  params: Record<string, NotificationParamValue> | null,
  locale: AppLocale,
  tTemplates: NotificationTranslator,
): string {
  switch (templateKey) {
    case 'claim_approved': {
      const schemeTitle = readStr(
        params,
        'schemeTitle',
        tTemplates('defaultSchemeTitle'),
      );
      const requestedUnits = formatLocaleNumber(
        readNum(params, 'requestedUnits', 1),
        locale,
      );
      const voucherCode = readStr(params, 'voucherCode', '—');
      return tTemplates('claim_approved', {
        schemeTitle,
        requestedUnits,
        voucherCode,
      });
    }

    case 'claim_rejected': {
      const schemeTitle = readStr(
        params,
        'schemeTitle',
        tTemplates('defaultSchemeTitle'),
      );
      const reason = readStr(params, 'reason');
      return tTemplates('claim_rejected', {
        schemeTitle,
        hasReason: reason ? 'yes' : 'no',
        reason,
      });
    }

    case 'claim_cancelled': {
      const schemeTitle = readStr(
        params,
        'schemeTitle',
        tTemplates('defaultSchemeTitle'),
      );
      const requestedUnits = formatLocaleNumber(
        readNum(params, 'requestedUnits', 1),
        locale,
      );
      const reason = readStr(
        params,
        'reason',
        tTemplates('defaultCancelledReason'),
      );
      return tTemplates('claim_cancelled', {
        schemeTitle,
        requestedUnits,
        reason,
      });
    }

    case 'account_verified':
      return tTemplates('account_verified');

    case 'account_rejected': {
      const reason = readStr(params, 'reason');
      return tTemplates('account_rejected', {
        hasReason: reason ? 'yes' : 'no',
        reason,
      });
    }

    case 'account_revoked': {
      const reason = readStr(params, 'reason');
      return tTemplates('account_revoked', {
        hasReason: reason ? 'yes' : 'no',
        reason,
      });
    }

    case 'ward_changed': {
      const municipalityName = readStr(
        params,
        'municipalityName',
        tTemplates('defaultMunicipality'),
      );
      const wardNumber = formatLocaleNumber(
        readNum(params, 'wardNumber', 1),
        locale,
      );
      const resetState = params?.resetToPending === true ? 'reset' : 'keep';
      return tTemplates('ward_changed', {
        municipalityName,
        wardNumber,
        resetState,
      });
    }

    case 'product_flagged': {
      const productTitle = readStr(
        params,
        'productTitle',
        tTemplates('defaultProductTitle'),
      );
      const reason = readStr(params, 'reason');
      return tTemplates('product_flagged', {
        productTitle,
        hasReason: reason ? 'yes' : 'no',
        reason,
      });
    }

    case 'product_unflagged': {
      const productTitle = readStr(
        params,
        'productTitle',
        tTemplates('defaultProductTitle'),
      );
      return tTemplates('product_unflagged', { productTitle });
    }

    case 'vendor_review_required':
      return tTemplates('vendor_review_required');

    case 'claim_submitted': {
      const schemeTitle = readStr(
        params,
        'schemeTitle',
        tTemplates('defaultSchemeTitle'),
      );
      const claimId = readStr(params, 'applicationId', readStr(params, 'claimId', '—'));
      return tTemplates('claim_submitted', { schemeTitle, claimId });
    }

    case 'voucher_collected': {
      const schemeTitle = readStr(
        params,
        'schemeTitle',
        tTemplates('defaultSchemeTitle'),
      );
      const voucherCode = readStr(params, 'voucherCode', '—');
      return tTemplates('voucher_collected', { schemeTitle, voucherCode });
    }

    case 'password_changed':
      return tTemplates('password_changed');

    case 'registration_attempt':
      return tTemplates('registration_attempt');

    case 'otp_phone_verification':
      return tTemplates('otp_phone_verification');

    case 'otp_password_reset':
      return tTemplates('otp_password_reset');

    default:
      return tTemplates('unknown');
  }
}

/**
 * Resolves the target route for clicking an in-app notification row according to type and viewer role.
 */
export function getNotificationHref(
  templateKey: string,
  viewerRole?: UserRole | null,
  params?: Record<string, NotificationParamValue> | null,
): string | null {
  if (templateKey === 'officer_invite') {
    return null;
  }
  if (templateKey === 'claim_submitted') {
    const claimId = readNum(params ?? null, 'applicationId', readNum(params ?? null, 'claimId', 0));
    const schemeId = readNum(params ?? null, 'schemeId', 0);
    if (claimId > 0 && schemeId > 0) {
      return `/officer/claims/${claimId}?schemeId=${schemeId}`;
    }
    return '/officer/claims';
  }
  if (templateKey === 'voucher_collected') {
    return '/farmer/claims';
  }
  if (templateKey === 'vendor_review_required') {
    return '/vendor/profile';
  }
  if (templateKey.startsWith('claim_')) {
    return '/farmer/claims';
  }
  if (templateKey.startsWith('account_') || templateKey === 'ward_changed') {
    if (viewerRole === 'VENDOR') {
      return '/vendor';
    }
    if (viewerRole === 'OFFICER') {
      return '/officer';
    }
    if (viewerRole === 'ADMIN') {
      return '/admin';
    }
    return '/farmer';
  }
  if (templateKey.startsWith('product_')) {
    return '/vendor/products';
  }
  if (templateKey === 'password_changed') {
    return '/account';
  }
  return null;
}
