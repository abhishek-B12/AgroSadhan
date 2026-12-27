import { routing } from '@/i18n/routing';
import type { UserRole } from './types/session';

export const ROLE_HOMES: Record<UserRole, string> = {
  FARMER: '/farmer',
  VENDOR: '/vendor',
  OFFICER: '/officer',
  ADMIN: '/admin',
};

const ALLOWED_ROLE_PREFIXES: Record<UserRole, ReadonlyArray<string>> = {
  FARMER: ['/farmer'],
  VENDOR: ['/vendor'],
  OFFICER: ['/officer'],
  ADMIN: ['/admin', '/officer'],
};

const ROLE_PREFIXES = ['/farmer', '/vendor', '/officer', '/admin'] as const;
const MAX_NEXT_LENGTH = 300;
const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/;
const SCHEME_REGEX = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const ENCODED_SLASH_PREFIX_REGEX = /^\/?(?:%2f|%5c)/i;

function resolveLocale(locale: string): string {
  return (routing.locales as readonly string[]).includes(locale)
    ? locale
    : routing.defaultLocale;
}

function getFallbackPath(locale: string, role?: UserRole | null): string {
  if (role && ROLE_HOMES[role]) {
    return `/${locale}${ROLE_HOMES[role]}`;
  }
  return `/${locale}`;
}

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function safeNextPath(
  raw: string | null | undefined,
  locale: string,
  role?: UserRole | null,
): string {
  const safeLocale = resolveLocale(locale);
  const fallback = getFallbackPath(safeLocale, role);

  if (typeof raw !== 'string') {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_NEXT_LENGTH) {
    return fallback;
  }

  if (
    CONTROL_CHAR_REGEX.test(trimmed) ||
    trimmed.includes('\\') ||
    SCHEME_REGEX.test(trimmed) ||
    ENCODED_SLASH_PREFIX_REGEX.test(trimmed)
  ) {
    return fallback;
  }

  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }

  if (
    CONTROL_CHAR_REGEX.test(decoded) ||
    decoded.includes('\\') ||
    !decoded.startsWith('/') ||
    decoded.startsWith('//')
  ) {
    return fallback;
  }

  const rawPathSegment = trimmed.split(/[?#]/, 1)[0] ?? '';
  if (
    rawPathSegment.includes(':') ||
    rawPathSegment.split('/').some((seg) => seg === '..' || seg === '.')
  ) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, 'https://agrosadhan.local');
  } catch {
    return fallback;
  }

  if (
    parsed.origin !== 'https://agrosadhan.local' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    !parsed.pathname.startsWith('/') ||
    parsed.pathname.startsWith('//') ||
    parsed.pathname.includes(':')
  ) {
    return fallback;
  }

  const matchedLocale = (routing.locales as readonly string[]).find((loc) =>
    matchesPrefix(parsed.pathname, `/${loc}`),
  );
  if (!matchedLocale) {
    return fallback;
  }

  const pathWithoutLocale =
    parsed.pathname.slice(matchedLocale.length + 1) || '/';

  if (role && ROLE_HOMES[role]) {
    const allowedPrefixes = ALLOWED_ROLE_PREFIXES[role] ?? [];
    const hitsOtherRole = ROLE_PREFIXES.some(
      (prefix) =>
        !allowedPrefixes.includes(prefix) &&
        matchesPrefix(pathWithoutLocale, prefix),
    );
    if (hitsOtherRole) {
      return fallback;
    }
  }

  const finalPath = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  return finalPath.length <= MAX_NEXT_LENGTH ? finalPath : fallback;
}
