import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { safeNextPath } from './safe-next';
import { getSession } from './session';
import type { SessionUser, UserRole } from './types/session';

export const ALL_SIGNED_IN_ROLES: readonly UserRole[] = [
  'FARMER',
  'VENDOR',
  'OFFICER',
  'ADMIN',
];

/**
 * Verifies the active session on the server and enforces allowed roles.
 * Redirects unauthenticated visitors to /[locale]/login?next=... and wrong roles to /[locale]/forbidden.
 */
export async function requireRole(
  roles: readonly UserRole[],
  fallbackPath?: string,
): Promise<SessionUser> {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);

  if (!session) {
    const headerList = await headers();
    const rawNext =
      headerList.get('x-ag-next-path') ||
      (fallbackPath ? `/${locale}${fallbackPath}` : `/${locale}`);
    const safeNext = safeNextPath(rawNext, locale);

    redirect(`/${locale}/login?next=${encodeURIComponent(safeNext)}`);
  }

  if (!roles.includes(session.role)) {
    redirect(`/${locale}/forbidden`);
  }

  return session;
}
