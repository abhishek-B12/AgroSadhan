'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Sheet } from '@/components/ui/sheet';
import {
  useMotionPreference,
  type MotionPreference,
} from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export type ThemePreference = 'light' | 'dark' | 'system';

const THEME_STORAGE_KEY = 'ag_theme';
const THEME_EVENT = 'ag-theme-change';

function getStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore
  }
  return 'system';
}

function applyTheme(pref: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  if (pref === 'light') root.classList.add('light');
  if (pref === 'dark') root.classList.add('dark');
}

function subscribeTheme(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

function persistTheme(next: ThemePreference): void {
  try {
    if (next === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
      document.cookie = `${THEME_STORAGE_KEY}=; path=/; max-age=0; SameSite=Lax`;
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      document.cookie = `${THEME_STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    }
  } catch {
    // ignore
  }
  applyTheme(next);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function DisplaySettingsControls({
  onDone,
}: {
  onDone?: () => void;
}) {
  const t = useTranslations('displaySettings');
  const { preference: motionPref, setPreference: setMotionPref } =
    useMotionPreference();
  const theme = useSyncExternalStore(
    subscribeTheme,
    getStoredTheme,
    (): ThemePreference => 'system',
  );

  const chooseTheme = (next: ThemePreference) => {
    persistTheme(next);
  };

  const chooseMotion = (next: MotionPreference) => {
    setMotionPref(next);
  };

  const themeOptions: Array<{ value: ThemePreference; label: string; help: string }> = [
    { value: 'light', label: t('themeLight'), help: t('themeLightHelp') },
    { value: 'dark', label: t('themeDark'), help: t('themeDarkHelp') },
    { value: 'system', label: t('themeSystem'), help: t('themeSystemHelp') },
  ];

  const motionOptions: Array<{ value: MotionPreference; label: string; help: string }> = [
    { value: 'full', label: t('motionFull'), help: t('motionFullHelp') },
    { value: 'reduced', label: t('motionReduced'), help: t('motionReducedHelp') },
    { value: 'lite', label: t('motionOff'), help: t('motionOffHelp') },
  ];

  return (
    <div className="space-y-5 text-sm">
      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold uppercase tracking-wide text-text-muted">
          {t('themeHeading')}
        </legend>
        <div className="space-y-1.5">
          {themeOptions.map((opt) => (
            <label
              key={opt.value}
              className={cn(
                'flex cursor-pointer items-start gap-2.5 rounded-[4px] border px-3 py-2',
                theme === opt.value
                  ? 'border-primary bg-surface-2'
                  : 'border-border bg-surface hover:border-text-muted',
              )}
            >
              <input
                type="radio"
                name="ag-display-theme"
                value={opt.value}
                checked={theme === opt.value}
                onChange={() => chooseTheme(opt.value)}
                className="mt-1 accent-primary"
              />
              <span>
                <span className="block font-medium text-text">{opt.label}</span>
                <span className="block text-xs text-text-muted">{opt.help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold uppercase tracking-wide text-text-muted">
          {t('motionHeading')}
        </legend>
        <div className="space-y-1.5">
          {motionOptions.map((opt) => (
            <label
              key={opt.value}
              className={cn(
                'flex cursor-pointer items-start gap-2.5 rounded-[4px] border px-3 py-2',
                motionPref === opt.value
                  ? 'border-primary bg-surface-2'
                  : 'border-border bg-surface hover:border-text-muted',
              )}
            >
              <input
                type="radio"
                name="ag-display-motion"
                value={opt.value}
                checked={motionPref === opt.value}
                onChange={() => chooseMotion(opt.value)}
                className="mt-1 accent-primary"
              />
              <span>
                <span className="block font-medium text-text">{opt.label}</span>
                <span className="block text-xs text-text-muted">{opt.help}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {onDone ? (
        <button
          type="button"
          onClick={onDone}
          className="inline-flex min-h-[40px] w-full items-center justify-center rounded-[4px] border border-border bg-surface-2 px-3 text-sm font-medium text-text hover:border-text-muted"
        >
          {t('done')}
        </button>
      ) : null}
    </div>
  );
}

export function DisplaySettingsTrigger({
  className,
  label,
}: {
  className?: string;
  label?: string;
}) {
  const t = useTranslations('displaySettings');
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!open || isMobile) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, isMobile]);

  useEffect(() => {
    const onOpenEvent = () => setOpen(true);
    window.addEventListener('ag-open-display-settings', onOpenEvent);
    return () => window.removeEventListener('ag-open-display-settings', onOpenEvent);
  }, []);

  return (
    <div ref={wrapRef} className="relative inline-flex">
      <button
        type="button"
        data-testid="display-settings-trigger"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex min-h-[40px] items-center text-sm text-text-muted underline-offset-4 hover:text-text hover:underline',
          className,
        )}
      >
        {label ?? t('title')}
      </button>

      {open && !isMobile ? (
        <div
          role="dialog"
          aria-label={t('title')}
          className="absolute bottom-full right-0 z-50 mb-2 w-80 rounded-[6px] border border-border bg-surface p-4 shadow-[var(--shadow-md)]"
        >
          <p className="mb-3 text-sm font-semibold text-text">{t('title')}</p>
          <DisplaySettingsControls onDone={() => setOpen(false)} />
        </div>
      ) : null}

      {isMobile ? (
        <Sheet open={open} onClose={() => setOpen(false)} title={t('title')}>
          <div className="p-4">
            <DisplaySettingsControls onDone={() => setOpen(false)} />
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
