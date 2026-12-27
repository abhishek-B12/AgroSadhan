import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { ProductCardLabels } from './product-card';
import type { SchemeCardLabels } from './scheme-card';

type Translator = (
  key: string,
  values?: Record<string, string | number | Date>,
) => string;

export function buildProductCardLabels(
  tProduct: Translator,
): ProductCardLabels {
  return {
    stockIn: tProduct('stockIn'),
    stockLow: (count) => tProduct('stockLow', { count }),
    stockOut: tProduct('stockOut'),
    discountBadge: (percent) => tProduct('discountBadge', { percent }),
    perUnit: (unit) => tProduct('perUnit', { unit }),
    wardFormat: (municipality, ward) =>
      tProduct('vendorWardFormat', { municipality, ward }),
    imageAlt: (title) => tProduct('imageAlt', { title }),
    placeholderAlt: (title) => tProduct('placeholderAlt', { title }),
  };
}

export function buildSchemeCardLabels(
  tSchemes: Translator,
  locale: AppLocale = 'en',
): SchemeCardLabels {
  return {
    wholeMunicipality: tSchemes('wholeMunicipality'),
    wardLabel: (ward) => tSchemes('wardNumber', { ward }),
    subsidyRate: tSchemes('subsidyRate'),
    maxGrant: tSchemes('maxGrant'),
    quotaProgress: tSchemes('quotaProgress'),
    quotaRemaining: (remaining, total, symbol) =>
      tSchemes('quotaRemaining', { remaining, total, symbol }),
    deadlineLabel: tSchemes('deadlineLabel'),
    daysLeftText: (days) =>
      tSchemes('daysLeft', { days, display: formatLocaleNumber(days, locale) }),
    closingToday: tSchemes('closingToday'),
    expiredTag: tSchemes('expiredTag'),
    closingSoon: tSchemes('closingSoon'),
    closedStatus: tSchemes('closedStatus'),
    draftStatus: tSchemes('draftStatus'),
    perFarmerLimit: tSchemes('perFarmerLimit'),
    perFarmerUnits: (limit, symbol) =>
      tSchemes('perFarmerUnits', { limit, symbol }),
    viewDetails: tSchemes('viewDetails'),
  };
}
