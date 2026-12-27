export function getApiUrl(): string {
  if (typeof window !== 'undefined') {
    throw new Error(
      'API_URL is server-only and cannot be accessed in the browser.',
    );
  }
  const raw = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
  return raw.replace(/\/+$/, '');
}

export function getSessionCookieName(): string {
  return process.env.SESSION_COOKIE_NAME?.trim() || 'ag_session';
}

const DEMO_MODE_KEY = 'NEXT_PUBLIC_DEMO_MODE';

export function isDemoModeEnabled(): boolean {
  if (typeof window === 'undefined') {
    return process.env[DEMO_MODE_KEY] === '1';
  }
  return process.env.NEXT_PUBLIC_DEMO_MODE === '1';
}
