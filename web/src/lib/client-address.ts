import { isIP } from 'node:net';

export interface HeaderReader {
  get(name: string): string | null | undefined;
}

/**
 * Returns the first valid IPv4/IPv6 address from x-forwarded-for only when
 * TRUST_FORWARDED_FOR=1. Returns null otherwise so callers send no forwarded header.
 */
export function getForwardedAddress(headers: HeaderReader): string | null {
  if (process.env.TRUST_FORWARDED_FOR !== '1') {
    return null;
  }

  const raw = headers.get('x-forwarded-for');
  if (!raw) {
    return null;
  }

  for (const part of raw.split(',')) {
    const candidate = part.trim();
    if (candidate && isIP(candidate) !== 0) {
      return candidate;
    }
  }

  return null;
}
