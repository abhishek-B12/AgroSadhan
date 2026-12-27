'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useRef, type ReactNode } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

function getFocusables(el: HTMLElement): HTMLElement[] {
  return Array.from(
    el.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((node) => node.getClientRects().length > 0);
}

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: SheetProps) {
  const tCommon = useTranslations('common');
  const tKit = useTranslations('designKit.sheet');
  const { resolvedMode, isReduced } = useMotionPreference();

  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closingRef = useRef(false);
  const animRef = useRef<Animation | null>(null);
  const onCloseRef = useRef(onClose);
  const isReducedRef = useRef(isReduced);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    isReducedRef.current = isReduced;
  }, [isReduced]);

  const dismissAnimated = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;

    const panel = panelRef.current;
    if (!panel || isReducedRef.current || typeof panel.animate !== 'function') {
      closingRef.current = false;
      onCloseRef.current();
      return;
    }

    const currentY = new DOMMatrix(getComputedStyle(panel).transform).m42;
    const targetY = Math.max(panel.offsetHeight || 360, 240);
    animRef.current?.cancel();
    const anim = panel.animate(
      [
        { opacity: 1, transform: `translate3d(0, ${currentY}px, 0)` },
        { opacity: 0.25, transform: `translate3d(0, ${targetY}px, 0)` },
      ],
      { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    );
    animRef.current = anim;
    anim.onfinish = () => {
      anim.cancel();
      closingRef.current = false;
      onCloseRef.current();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    closingRef.current = false;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const panel = panelRef.current;
    if (panel) {
      const reduced = isReducedRef.current;
      panel.style.transform = reduced ? '' : 'translate3d(0, 0, 0)';
      if (typeof panel.animate === 'function') {
        const enterAnim = panel.animate(
          reduced
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [
                { opacity: 0, transform: 'translate3d(0, 100%, 0)' },
                { opacity: 1, transform: 'translate3d(0, 0, 0)' },
              ],
          { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
        animRef.current = enterAnim;
      }
      const focusables = getFocusables(panel);
      (focusables[0] ?? panel).focus();
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dismissAnimated();
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = getFocusables(panelRef.current);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            !panelRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            !panelRef.current.contains(document.activeElement))
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open, dismissAnimated]);

  const startDrag = (startEvent: React.PointerEvent<HTMLDivElement>) => {
    const panel = panelRef.current;
    if (!panel || isReducedRef.current) return;

    animRef.current?.cancel();
    const startY = startEvent.clientY;
    const samples: Array<{ y: number; t: number }> = [
      { y: startY, t: startEvent.timeStamp || performance.now() },
    ];
    let latestOffset = 0;

    const onMove = (ev: PointerEvent) => {
      const rawDy = ev.clientY - startY;
      // Rubber-band resistance when dragging upward past 0
      const damped =
        rawDy < 0 ? -Math.pow(-rawDy, 0.72) * 2.2 : rawDy;
      latestOffset = damped;
      panel.style.transform = `translate3d(0, ${damped}px, 0)`;

      const now = ev.timeStamp || performance.now();
      samples.push({ y: ev.clientY, t: now });
      if (samples.length > 5) samples.shift();
    };

    const onEnd = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);

      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = Math.max(1, last.t - first.t);
      const velocityPxPerMs = (last.y - first.y) / dt;
      const height = panel.offsetHeight || 360;

      if (velocityPxPerMs > 0.5 || latestOffset > height * 0.4) {
        dismissAnimated();
        return;
      }

      if (typeof panel.animate === 'function') {
        const snap = panel.animate(
          [
            { transform: `translate3d(0, ${latestOffset}px, 0)` },
            { transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
        );
        animRef.current = snap;
        snap.onfinish = () => {
          panel.style.transform = 'translate3d(0, 0, 0)';
          snap.cancel();
        };
      } else {
        panel.style.transform = 'translate3d(0, 0, 0)';
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-text/45 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismissAnimated();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        data-testid="ag-sheet"
        className={cn(
          'w-full max-w-lg rounded-t-lg border border-border shadow-md sm:rounded-lg',
          resolvedMode === 'full' ? 'bg-surface/95 backdrop-blur' : 'bg-surface',
          className,
        )}
      >
        <div
          data-testid="sheet-drag-handle"
          onPointerDown={startDrag}
          className="flex cursor-grab flex-col items-center border-b border-border px-5 pb-3 pt-2.5 active:cursor-grabbing touch-none"
        >
          <span
            aria-label={tKit('dragHint')}
            className="mb-2 h-1.5 w-12 rounded-full bg-border"
          />
          <div className="flex w-full items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="text-lg font-bold text-text">
                {title}
              </h2>
              {description ? (
                <p id={descId} className="mt-0.5 text-sm text-text-muted">
                  {description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={dismissAnimated}
              aria-label={tCommon('close')}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
