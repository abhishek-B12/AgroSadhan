import { cookies } from 'next/headers';
import { cache } from 'react';
import { ApiError, apiFetch } from './api-client';
import { getSessionCookieName } from './env';
import type { SessionUser } from './types/session';

/**
 * Cached per-request server helper reading the httpOnly JWT cookie and validating via GET /users/me.
 * Treats 401 as signed out and clears the stale cookie when mutable.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const cookieName = getSessionCookieName();
  const token = cookieStore.get(cookieName)?.value;

  if (!token) {
    return null;
  }

  try {
    return await apiFetch<SessionUser>('/users/me', {
      token,
      cache: 'no-store',
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      try {
        cookieStore.delete(cookieName);
      } catch {
        // cookies().delete() is only writable inside Server Actions / Route Handlers
      }
      return null;
    }
    return null;
  }
});
