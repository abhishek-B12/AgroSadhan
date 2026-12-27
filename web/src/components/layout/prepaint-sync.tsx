'use client';

import { useLayoutEffect, type ReactNode } from 'react';
import {
  applyMotionModeToDocument,
  getStoredMotionPreference,
  isSaveDataOr2g,
  MotionSsrContext,
  resolveMotionMode,
  type ResolvedMotionMode,
} from '@/hooks/use-motion-preference';

const THEME_STORAGE_KEY = 'ag_theme';
const THEME_COOKIE_NAME = 'ag_theme';
const MOTION_COOKIE_NAME = 'ag_motion';

function setPreferenceCookie(name: string, value: string): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
}

export function PrepaintSync({
  initialMotion,
  children,
}: {
  initialMotion?: ResolvedMotionMode;
  children: ReactNode;
}) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    try {
      const cookieTheme = document.cookie
        .split('; ')
        .find((c) => c.startsWith(`${THEME_COOKIE_NAME}=`))
        ?.split('=')[1];
      const storedTheme =
        window.localStorage.getItem(THEME_STORAGE_KEY) ||
        cookieTheme ||
        'system';
      const osDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        storedTheme === 'dark' || (storedTheme === 'system' && osDark);

      root.classList.toggle('dark', isDark);
      root.classList.toggle('light', !isDark && storedTheme === 'light');
      if (storedTheme === 'light' || storedTheme === 'dark') {
        setPreferenceCookie(THEME_COOKIE_NAME, storedTheme);
      }

      const pref = getStoredMotionPreference();
      const osReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const resolved = resolveMotionMode(pref, osReduced, isSaveDataOr2g());
      applyMotionModeToDocument(resolved);
      if (pref !== 'system') {
        setPreferenceCookie(MOTION_COOKIE_NAME, pref);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  return (
    <MotionSsrContext.Provider value={initialMotion ?? 'system'}>
      {children}
    </MotionSsrContext.Provider>
  );
}
