import type { JwtSignOptions } from '@nestjs/jwt';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters');
  }
  return secret;
}

type DurationUnit = 'ms' | 's' | 'm' | 'h' | 'd' | 'w' | 'y';
type DurationString = `${number}${DurationUnit}`;

function isDurationString(value: string): value is DurationString {
  return /^\d+(ms|s|m|h|d|w|y)$/.test(value);
}

export function getJwtExpiresIn(): JwtSignOptions['expiresIn'] {
  const raw = process.env.JWT_EXPIRATION?.trim();
  if (!raw) {
    return '7d';
  }
  if (/^\d+$/.test(raw)) {
    return Number(raw);
  }
  if (isDurationString(raw)) {
    return raw;
  }
  throw new Error(
    `Invalid JWT_EXPIRATION "${raw}". Use seconds or a duration like 7d, 12h, 30m.`,
  );
}
