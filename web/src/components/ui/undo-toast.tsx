'use client';

import { RotateCcw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface PendingUndoEntry {
  id: string;
  label: string;
}

export function useUndoCollapse(delayMs = 5000) {
  const [pendingEntries, setPendingEntries] = useState<PendingUndoEntry[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const clearEntryTimer = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      for (const t of map.values()) clearTimeout(t);
      map.clear();
    };
  }, []);

  const scheduleCollapse = useCallback(
    (id: string, label: string, onCommit: () => void | Promise<void>) => {
      clearEntryTimer(id);
      setPendingEntries((prev) => [
        ...prev.filter((item) => item.id !== id),
        { id, label },
      ]);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setPendingEntries((prev) => prev.filter((item) => item.id !== id));
        void onCommit();
      }, delayMs);

      timersRef.current.set(id, timer);
    },
    [clearEntryTimer, delayMs],
  );

  const undo = useCallback(
    (id: string) => {
      clearEntryTimer(id);
      setPendingEntries((prev) => prev.filter((item) => item.id !== id));
    },
    [clearEntryTimer],
  );

  const isCollapsed = useCallback(
    (id: string) => pendingEntries.some((item) => item.id === id),
    [pendingEntries],
  );

  return {
    pendingEntries,
    scheduleCollapse,
    undo,
    isCollapsed,
  };
}

export interface UndoToastProps {
  entries: PendingUndoEntry[];
  onUndo: (id: string) => void;
  onDismiss?: (id: string) => void;
  className?: string;
}

export function UndoToast({
  entries,
  onUndo,
  onDismiss,
  className,
}: UndoToastProps) {
  const tKit = useTranslations('designKit.undoToast');
  const { isReduced } = useMotionPreference();

  if (entries.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed bottom-4 left-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2',
        className,
      )}
    >
      {entries.map((entry) => (
        <div
          key={entry.id}
          data-undo-toast-id={entry.id}
          className={cn(
            'flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3 text-sm shadow-md',
            !isReduced ? 'transition-transform duration-[var(--motion-duration-small)]' : '',
          )}
        >
          <span className="min-w-0 flex-1 truncate font-medium text-text">
            {entry.label}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onUndo(entry.id)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-sm bg-accent-soft px-3 text-xs font-bold text-primary hover:bg-primary hover:text-primary-contrast cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tKit('undoButton')}</span>
            </button>
            {onDismiss ? (
              <button
                type="button"
                onClick={() => onDismiss(entry.id)}
                aria-label={tKit('dismissLabel')}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
