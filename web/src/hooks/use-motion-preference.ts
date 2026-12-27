'use client';

import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';

export type MotionPreference = 'system' | 'full' | 'reduced' | 'lite';
export type ResolvedMotionMode = 'full' | 'reduced' | 'lite';

export const MotionSsrContext = createContext<MotionPreference>('system');

const STORAGE_KEY = 'ag_motion';
const MOTION_EVENT = 'ag-motion-change';

export function resolveMotionMode(
  pref: MotionPreference,
  osPrefersReduced: boolean,
  saveDataOr2g = false,
): ResolvedMotionMode {
  if (pref === 'full' || pref === 'reduced' || pref === 'lite') {
    return pref;
  }
  if (saveDataOr2g) {
    return 'lite';
  }
  return osPrefersReduced ? 'reduced' : 'full';
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function isSaveDataOr2g(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike })
    .connection;
  if (!conn) return false;
  if (conn.saveData === true) return true;
  return conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g';
}

export function getStoredMotionPreference(): MotionPreference {
  if (typeof window === 'undefined') {
    return 'system';
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'full' || raw === 'reduced' || raw === 'lite' || raw === 'system') {
      return raw;
    }
  } catch {
    // Ignore storage access errors in private browsing
  }
  return 'system';
}

function getOsReducedSnapshot(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function applyMotionModeToDocument(mode: ResolvedMotionMode): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.setAttribute('data-motion', mode);
}

function subscribeMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const syncAndNotify = () => {
    const mode = resolveMotionMode(
      getStoredMotionPreference(),
      mediaQuery.matches,
      isSaveDataOr2g(),
    );
    applyMotionModeToDocument(mode);
    onChange();
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      syncAndNotify();
    }
  };

  window.addEventListener(MOTION_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  mediaQuery.addEventListener('change', syncAndNotify);

  return () => {
    window.removeEventListener(MOTION_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    mediaQuery.removeEventListener('change', syncAndNotify);
  };
}

export function useMotionPreference() {
  const ssrPreference = useContext(MotionSsrContext);
  const preference = useSyncExternalStore(
    subscribeMotion,
    getStoredMotionPreference,
    (): MotionPreference => ssrPreference,
  );
  const osReduced = useSyncExternalStore(
    subscribeMotion,
    getOsReducedSnapshot,
    (): boolean => false,
  );

  const saveDataOr2g = useSyncExternalStore(
    subscribeMotion,
    isSaveDataOr2g,
    (): boolean => false,
  );

  const resolvedMode = resolveMotionMode(preference, osReduced, saveDataOr2g);

  const setPreference = useCallback((next: MotionPreference) => {
    try {
      if (next === 'system') {
        window.localStorage.removeItem(STORAGE_KEY);
        document.cookie = `${STORAGE_KEY}=; path=/; max-age=0; SameSite=Lax`;
      } else {
        window.localStorage.setItem(STORAGE_KEY, next);
        document.cookie = `${STORAGE_KEY}=${encodeURIComponent(next)}; path=/; max-age=31536000; SameSite=Lax`;
      }
    } catch {
      // Ignore storage access errors
    }
    const mode = resolveMotionMode(
      next,
      getOsReducedSnapshot(),
      isSaveDataOr2g(),
    );
    applyMotionModeToDocument(mode);
    window.dispatchEvent(new Event(MOTION_EVENT));
  }, []);

  return {
    preference,
    resolvedMode,
    isReduced: resolvedMode !== 'full',
    isLite: resolvedMode === 'lite',
    setPreference,
  };
}
