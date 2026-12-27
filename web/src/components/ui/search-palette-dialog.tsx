'use client';

import { ArrowRight, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export interface SearchPaletteEntry {
  id: string;
  group: 'product' | 'scheme' | 'role';
  title: string;
  subtitle: string;
  href: string;
}

export interface SearchPaletteDialogProps {
  open: boolean;
  onClose: () => void;
  items?: SearchPaletteEntry[];
  onSelectEntry?: (entry: SearchPaletteEntry) => void;
}

interface RawProductHit {
  id?: number;
  title?: string;
  category?: { name?: string };
}

export function SearchPaletteDialog({
  open,
  onClose,
  items,
  onSelectEntry,
}: SearchPaletteDialogProps) {
  const t = useTranslations('designKit.search');
  const { isReduced } = useMotionPreference();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [liveProducts, setLiveProducts] = useState<SearchPaletteEntry[]>([]);

  const defaultItems: SearchPaletteEntry[] = useMemo(
    () => [
      { id: 'p-tiller', group: 'product', title: t('samples.powerTillerTitle'), subtitle: t('samples.powerTillerSub'), href: '/marketplace?search=Power+Tiller' },
      { id: 'p-sprayer', group: 'product', title: t('samples.sprayerTitle'), subtitle: t('samples.sprayerSub'), href: '/marketplace?search=Sprayer' },
      { id: 's-all', group: 'scheme', title: t('samples.schemesTitle'), subtitle: t('samples.schemesSub'), href: '/subsidies' },
      { id: 's-sub-mkt', group: 'scheme', title: t('samples.subsidyMarketTitle'), subtitle: t('samples.subsidyMarketSub'), href: '/marketplace?subsidyAvailable=true' },
      { id: 'r-farmer', group: 'role', title: t('samples.farmerTitle'), subtitle: t('samples.farmerSub'), href: '/farmer' },
      { id: 'r-vendor', group: 'role', title: t('samples.vendorTitle'), subtitle: t('samples.vendorSub'), href: '/vendor' },
      { id: 'r-officer', group: 'role', title: t('samples.officerTitle'), subtitle: t('samples.officerSub'), href: '/officer' },
      { id: 'r-admin', group: 'role', title: t('samples.adminTitle'), subtitle: t('samples.adminSub'), href: '/admin' },
    ],
    [t],
  );

  useEffect(() => {
    if (!open || items) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ limit: '5', page: '1' });
        if (query.trim()) params.set('search', query.trim());
        const res = await fetch(`/api/proxy/products?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          data?: { items?: RawProductHit[] };
        };
        const rows = json.data?.items ?? [];
        const mapped: SearchPaletteEntry[] = [];
        for (const p of rows) {
          if (typeof p.id === 'number' && p.title) {
            mapped.push({
              id: `live-product-${p.id}`,
              group: 'product',
              title: p.title,
              subtitle: p.category?.name ?? t('groups.product'),
              href: `/marketplace/${p.id}`,
            });
          }
        }
        setLiveProducts(mapped);
      } catch {
        // Ignore aborted or offline palette queries
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [items, open, query, t]);

  const filtered = useMemo(() => {
    const base = items ?? defaultItems;
    const q = query.trim().toLowerCase();
    const staticMatches = !q
      ? base
      : base.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q) ||
            item.group.toLowerCase().includes(q),
        );
    if (items || liveProducts.length === 0) return staticMatches;
    return q ? [...liveProducts, ...staticMatches] : [...staticMatches, ...liveProducts];
  }, [defaultItems, items, liveProducts, query]);

  const safeIdx = Math.min(highlightIndex, Math.max(0, filtered.length - 1));

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const selectEntry = useCallback(
    (entry: SearchPaletteEntry) => {
      onClose();
      if (onSelectEntry) {
        onSelectEntry(entry);
      } else {
        router.push(entry.href);
      }
    },
    [onClose, onSelectEntry, router],
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (filtered.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((safeIdx + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((safeIdx - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setHighlightIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setHighlightIndex(filtered.length - 1);
    } else if (e.key === 'Enter' && filtered[safeIdx]) {
      e.preventDefault();
      selectEntry(filtered[safeIdx]);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-text/45 px-4 pt-16 sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('dialogLabel')}
        className={cn(
          'w-full max-w-lg overflow-hidden rounded-lg border border-border bg-surface shadow-md',
          isReduced
            ? 'transition-opacity duration-[var(--motion-duration-small)]'
            : 'transition-[transform,opacity] duration-[var(--motion-duration-small)] ease-[var(--motion-ease-out)]',
        )}
      >
        <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded="true"
            aria-controls="ag-search-listbox"
            aria-activedescendant={
              filtered[safeIdx] ? `search-opt-${filtered[safeIdx].id}` : undefined
            }
            aria-label={t('inputLabel')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlightIndex(0);
            }}
            placeholder={t('placeholder')}
            className="min-h-[44px] flex-1 bg-transparent text-base text-text placeholder:text-text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeLabel')}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul
          id="ag-search-listbox"
          role="listbox"
          aria-label={t('resultsLabel')}
          className="max-h-80 overflow-y-auto p-2"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-text-muted">
              {t('noResults')}
            </li>
          ) : (
            filtered.map((entry, idx) => {
              const active = idx === safeIdx;
              return (
                <li
                  key={entry.id}
                  id={`search-opt-${entry.id}`}
                  role="option"
                  aria-selected={active}
                >
                  <button
                    type="button"
                    onMouseEnter={() => setHighlightIndex(idx)}
                    onClick={() => selectEntry(entry)}
                    className={cn(
                      'flex min-h-[44px] w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left cursor-pointer',
                      active
                        ? 'bg-surface-2 text-primary'
                        : 'text-text hover:bg-surface-2/60',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {entry.title}
                      </p>
                      <p className="truncate text-xs text-text-muted">
                        {t(`groups.${entry.group}`)} · {entry.subtitle}
                      </p>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-text-muted"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
