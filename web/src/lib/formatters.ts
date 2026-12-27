export type AppLocale = 'en' | 'ne';

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const ASCII_TO_DEVANAGARI: Record<string, string> = {
  '0': '०',
  '1': '१',
  '2': '२',
  '3': '३',
  '4': '४',
  '5': '५',
  '6': '६',
  '7': '७',
  '8': '८',
  '9': '९',
};

const NEPALI_MONTHS: Record<string, string> = {
  Jan: 'जनवरी',
  Feb: 'फेब्रुअरी',
  Mar: 'मार्च',
  Apr: 'अप्रिल',
  May: 'मे',
  Jun: 'जुन',
  Jul: 'जुलाई',
  Aug: 'अगस्ट',
  Sep: 'सेप्टेम्बर',
  Oct: 'अक्टोबर',
  Nov: 'नोभेम्बर',
  Dec: 'डिसेम्बर',
  January: 'जनवरी',
  February: 'फेब्रुअरी',
  March: 'मार्च',
  April: 'अप्रिल',
  June: 'जुन',
  July: 'जुलाई',
  August: 'अगस्ट',
  September: 'सेप्टेम्बर',
  October: 'अक्टोबर',
  November: 'नोभेम्बर',
  December: 'डिसेम्बर',
};

function toDevanagariDigits(value: string): string {
  return value.replace(/[0-9]/g, (digit) => ASCII_TO_DEVANAGARI[digit] ?? digit);
}

/**
 * Converts Devanagari digits (०-९) into ASCII digits (0-9).
 */
export function normalizeDigits(value: string): string {
  return value.replace(/[०-९]/g, (digit) => DEVANAGARI_DIGITS[digit] ?? digit);
}

/**
 * Formats an amount in Nepali Rupees with Indian digit grouping (e.g. Rs. 1,23,456.00).
 */
export function formatNPR(amount: number | string): string {
  const numeric =
    typeof amount === 'number'
      ? amount
      : Number(normalizeDigits(String(amount)).replace(/,/g, '').trim());

  if (!Number.isFinite(numeric)) {
    return 'Rs. 0.00';
  }

  const isNegative = numeric < 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(numeric));

  return `${isNegative ? '-' : ''}Rs. ${formatted}`;
}

/**
 * Formats a date or ISO timestamp deterministically across Node SSR and Chromium CSR.
 */
export function formatDate(
  value: Date | string | number,
  locale: AppLocale = 'en',
  options?: Intl.DateTimeFormatOptions,
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const resolvedOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'Asia/Kathmandu',
    ...(options ?? {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
  };

  const formatter = new Intl.DateTimeFormat('en-US', resolvedOptions);
  if (locale !== 'ne') {
    return formatter.format(date);
  }

  const parts = formatter.formatToParts(date);
  if (!options) {
    const year = parts.find((p) => p.type === 'year')?.value ?? '';
    const monthRaw = parts.find((p) => p.type === 'month')?.value ?? '';
    const day = parts.find((p) => p.type === 'day')?.value ?? '';
    const month = NEPALI_MONTHS[monthRaw] ?? monthRaw;
    return toDevanagariDigits(`${year} ${month} ${day}`.trim());
  }

  const mapped = parts
    .map((part) => {
      if (part.type === 'month') {
        return NEPALI_MONTHS[part.value] ?? part.value;
      }
      if (part.type === 'dayPeriod') {
        return part.value === 'AM' ? 'बिहान' : 'बेलुका';
      }
      return part.value;
    })
    .join('');

  return toDevanagariDigits(mapped);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Formats an amount in Nepali Rupees with deterministic locale digits (en-IN for English,
 * Devanagari digits with Indian grouping for Nepali) and the Rs. prefix.
 */
export function formatMoney(
  amount: number | string,
  locale: AppLocale = 'en',
): string {
  const numeric =
    typeof amount === 'number'
      ? amount
      : Number(normalizeDigits(String(amount)).replace(/,/g, '').trim());

  const safeValue = Number.isFinite(numeric) ? numeric : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(safeValue));

  const localized = locale === 'ne' ? toDevanagariDigits(formatted) : formatted;
  return `${safeValue < 0 ? '-' : ''}Rs. ${localized}`;
}

/**
 * Formats an integer or rate deterministically using locale digits.
 */
export function formatLocaleNumber(
  value: number,
  locale: AppLocale = 'en',
  maximumFractionDigits = 2,
): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits,
  }).format(safeValue);
  return locale === 'ne' ? toDevanagariDigits(formatted) : formatted;
}

/**
 * Formats a deadline date cleanly in the active AgroSadhan locale.
 */
export function formatDeadline(
  value: Date | string | number,
  locale: AppLocale = 'en',
): string {
  return formatDate(value, locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Computes whole calendar days remaining until a deadline timestamp.
 * Positive when the deadline lies in the future, negative when expired, or null if invalid.
 */
export function daysLeft(
  value: Date | string | number,
  now: Date = new Date(),
): number | null {
  const deadline = value instanceof Date ? value : new Date(value);
  const deadlineMs = deadline.getTime();
  if (Number.isNaN(deadlineMs)) {
    return null;
  }

  const diffMs = deadlineMs - now.getTime();
  if (diffMs === 0) {
    return 0;
  }
  if (diffMs < 0) {
    return Math.floor(diffMs / MS_PER_DAY);
  }
  return Math.ceil(diffMs / MS_PER_DAY);
}
