'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import type { SearchPaletteEntry } from './search-palette-dialog';

const LazySearchPaletteDialog = lazy(() =>
  import('./search-palette-dialog').then((m) => ({
    default: m.SearchPaletteDialog,
  })),
);

export interface SearchExpandProps {
  customItems?: SearchPaletteEntry[];
  onSelectEntry?: (entry: SearchPaletteEntry) => void;
  onOpenChange?: (open: boolean) => void;
  enableShortcut?: boolean;
  className?: string;
}

export function SearchExpand({
  customItems,
  onSelectEntry,
  onOpenChange,
  enableShortcut = true,
  className,
}: SearchExpandProps) {
  const t = useTranslations('designKit.search');
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
    wasOpenRef.current = open;
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!enableShortcut) return;
    const trigger = triggerRef.current;
    trigger?.setAttribute('data-shortcut-ready', 'true');
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      trigger?.removeAttribute('data-shortcut-ready');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enableShortcut]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('triggerAria')}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          'inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-md border border-border bg-surface-2 px-2.5 text-xs font-medium text-text-muted hover:border-text-muted hover:text-text cursor-pointer',
          className,
        )}
      >
        <Search className="h-4 w-4 shrink-0 text-text" aria-hidden="true" />
        <span className="hidden xl:inline">{t('triggerLabel')}</span>
        <kbd className="hidden rounded-sm border border-border bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-text-muted sm:inline">
          ⌘K
        </kbd>
      </button>

      {open ? (
        <Suspense fallback={null}>
          <LazySearchPaletteDialog
            key="search-palette"
            open={open}
            onClose={() => setOpen(false)}
            items={customItems}
            onSelectEntry={onSelectEntry}
          />
        </Suspense>
      ) : null}
    </>
  );
}
