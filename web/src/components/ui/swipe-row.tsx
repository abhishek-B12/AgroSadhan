'use client';

import { useRef, useState, type ReactNode } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

const ACTION_REVEAL_PX = 96;

export interface SwipeRowProps {
  children: ReactNode;
  actionLabel: string;
  onAction: () => void;
  actionVariant?: 'danger' | 'primary';
  disabled?: boolean;
  showInlineTrigger?: boolean;
  contentClassName?: string;
  className?: string;
}

export function SwipeRow({
  children,
  actionLabel,
  onAction,
  actionVariant = 'danger',
  disabled = false,
  showInlineTrigger = true,
  contentClassName,
  className,
}: SwipeRowProps) {
  const { isReduced } = useMotionPreference();
  const trackRef = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  const setTrackOffset = (px: number, animated: boolean) => {
    const el = trackRef.current;
    if (!el || isReduced) return;
    el.style.transition = animated
      ? 'transform var(--motion-duration-small) var(--motion-ease-out)'
      : 'none';
    el.style.transform = `translate3d(${px}px, 0, 0)`;
  };

  const handlePointerDown = (startEvent: React.PointerEvent<HTMLDivElement>) => {
    if (isReduced || disabled) return;
    const target = startEvent.target as HTMLElement | null;
    if (target?.closest('button, a, input, select')) return;

    const startX = startEvent.clientX;
    const baseOffset = revealed ? -ACTION_REVEAL_PX : 0;
    let current = baseOffset;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const raw = baseOffset + dx;
      if (raw > 0) {
        current = Math.pow(raw, 0.65) * 1.5;
      } else if (raw < -ACTION_REVEAL_PX) {
        const extra = -raw - ACTION_REVEAL_PX;
        current = -ACTION_REVEAL_PX - Math.pow(extra, 0.72) * 1.8;
      } else {
        current = raw;
      }
      setTrackOffset(current, false);
    };

    const onEnd = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);

      const shouldReveal = current < -(ACTION_REVEAL_PX * 0.45);
      setRevealed(shouldReveal);
      setTrackOffset(shouldReveal ? -ACTION_REVEAL_PX : 0, true);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border border-border bg-surface-2',
        className,
      )}
    >
      <div className="flex items-stretch">
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          data-swipe-revealed={revealed ? 'true' : undefined}
          className={cn(
            'relative z-10 flex w-full shrink-0 items-center justify-between gap-3 bg-surface px-4 py-3 touch-pan-y',
            contentClassName,
          )}
        >
          <div className="min-w-0 flex-1">{children}</div>
          {showInlineTrigger && !disabled ? (
            <button
              type="button"
              onClick={onAction}
              className={cn(
                'inline-flex min-h-[44px] shrink-0 items-center rounded-md px-3 text-xs font-semibold cursor-pointer',
                actionVariant === 'danger'
                  ? 'bg-danger-soft text-danger hover:bg-danger hover:text-white'
                  : 'bg-accent-soft text-primary hover:bg-primary hover:text-primary-contrast',
                !isReduced ? 'sm:sr-only focus:not-sr-only' : '',
              )}
            >
              {actionLabel}
            </button>
          ) : null}
        </div>

        {!isReduced && !disabled ? (
          <button
            type="button"
            data-testid="swipe-row-action"
            tabIndex={revealed ? 0 : -1}
            aria-hidden={!revealed || undefined}
            onClick={() => {
              setRevealed(false);
              setTrackOffset(0, true);
              onAction();
            }}
            style={{ width: ACTION_REVEAL_PX }}
            className={cn(
              'absolute bottom-0 right-0 top-0 flex min-h-[48px] items-center justify-center px-2 text-xs font-bold cursor-pointer',
              actionVariant === 'danger'
                ? 'bg-danger text-white'
                : 'bg-primary text-primary-contrast',
            )}
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
