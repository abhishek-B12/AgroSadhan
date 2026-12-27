'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useSyncExternalStore } from 'react';
import { useSquashThumb } from '@/components/ui/toggle';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'ag_theme';
const THEME_EVENT = 'ag-theme-change';

function getStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'system';
}

function getOsDarkSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeToDocument(pref: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const shouldUseDark = pref === 'dark' || (pref === 'system' && getOsDarkSnapshot());
  document.documentElement.classList.toggle('dark', shouldUseDark);
  document.documentElement.classList.toggle('light', !shouldUseDark && pref === 'light');
}

function subscribeTheme(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onMediaChange = () => {
    if (getStoredTheme() === 'system') {
      applyThemeToDocument('system');
      onChange();
    }
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      applyThemeToDocument(getStoredTheme());
      onChange();
    }
  };
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  mq.addEventListener('change', onMediaChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    mq.removeEventListener('change', onMediaChange);
  };
}

export function ThemeSwitch({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const tTheme = useTranslations('theme');
  const { isReduced } = useMotionPreference();
  const thumbRef = useRef<HTMLSpanElement>(null);

  const pref = useSyncExternalStore(
    subscribeTheme,
    getStoredTheme,
    (): ThemePreference => 'system',
  );
  const osDark = useSyncExternalStore(
    subscribeTheme,
    getOsDarkSnapshot,
    (): boolean => false,
  );

  const isDark = pref === 'dark' || (pref === 'system' && osDark);
  const nextChoice = isDark ? 'light' : 'dark';

  useSquashThumb(thumbRef, isDark, isReduced, 16);

  const toggleTheme = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, nextChoice);
      document.cookie = `${STORAGE_KEY}=${nextChoice}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {
      // Ignore storage errors
    }
    applyThemeToDocument(nextChoice);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={`${tTheme('label')}: ${isDark ? tTheme('dark') : tTheme('light')}`}
      title={isDark ? tTheme('light') : tTheme('dark')}
      data-theme-choice={nextChoice}
      onClick={toggleTheme}
      className={cn(
        'inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2 text-xs font-semibold text-text hover:border-text-muted cursor-pointer',
        compact ? 'px-2' : 'px-2.5',
        className,
      )}
    >
      <Sun
        className={cn('h-3.5 w-3.5 shrink-0', !isDark ? 'text-primary' : 'text-text-muted')}
        aria-hidden="true"
      />
      <span
        aria-hidden="true"
        className={cn(
          'relative flex h-5 w-9 items-center rounded-full border border-border bg-bg p-0.5',
          isReduced && isDark ? 'justify-end' : 'justify-start',
        )}
      >
        <span
          ref={thumbRef}
          data-testid="theme-toggle-thumb"
          className="block h-3.5 w-3.5 rounded-full bg-primary shadow-sm"
          style={
            isReduced
              ? undefined
              : { transform: `translate3d(${isDark ? 16 : 0}px, 0, 0)` }
          }
        />
      </span>
      <Moon
        className={cn('h-3.5 w-3.5 shrink-0', isDark ? 'text-primary' : 'text-text-muted')}
        aria-hidden="true"
      />
    </button>
  );
}
