'use client';

import { useEffect, useId, useRef, type RefObject } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

const THUMB_TRAVEL_PX = 20;

export function useSquashThumb(
  thumbRef: RefObject<HTMLSpanElement | null>,
  checked: boolean,
  isReduced: boolean,
  travelPx = THUMB_TRAVEL_PX,
): void {
  const animRef = useRef<Animation | null>(null);
  const prevCheckedRef = useRef(checked);
  const mountedRef = useRef(false);

  useEffect(() => {
    const thumb = thumbRef.current;
    if (!thumb) return;

    if (!mountedRef.current) {
      mountedRef.current = true;
      prevCheckedRef.current = checked;
      thumb.style.transform = isReduced
        ? ''
        : `translate3d(${checked ? travelPx : 0}px, 0, 0)`;
      return;
    }

    if (prevCheckedRef.current === checked) return;
    prevCheckedRef.current = checked;

    if (isReduced || typeof thumb.animate !== 'function') {
      animRef.current?.cancel();
      thumb.style.transform = '';
      return;
    }

    let fromX = checked ? 0 : travelPx;
    const computed = getComputedStyle(thumb).transform;
    if (computed && computed !== 'none') {
      const m = new DOMMatrix(computed);
      fromX = m.m41;
    }
    animRef.current?.cancel();

    const targetX = checked ? travelPx : 0;
    const midX = (fromX + targetX) / 2;
    const anim = thumb.animate(
      [
        { transform: `translate3d(${fromX}px, 0, 0) scale(1, 1)` },
        {
          transform: `translate3d(${midX}px, 0, 0) scale(1.24, 0.84)`,
          offset: 0.45,
        },
        { transform: `translate3d(${targetX}px, 0, 0) scale(1, 1)` },
      ],
      {
        duration: 160,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );
    animRef.current = anim;
    anim.onfinish = () => {
      thumb.style.transform = `translate3d(${targetX}px, 0, 0)`;
      anim.cancel();
    };
  }, [checked, isReduced, thumbRef, travelPx]);
}

export interface ToggleProps {
  checked: boolean;
  onChange: (nextChecked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  id,
  className,
}: ToggleProps) {
  const { isReduced } = useMotionPreference();
  const autoId = useId();
  const resolvedId = id ?? `ag-toggle-${autoId}`;
  const thumbRef = useRef<HTMLSpanElement>(null);

  useSquashThumb(thumbRef, checked, isReduced, THUMB_TRAVEL_PX);

  return (
    <div className={cn('inline-flex items-start gap-3', className)}>
      <button
        id={resolvedId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-[44px] w-[52px] shrink-0 items-center px-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'relative flex h-7 w-12 items-center rounded-full border p-0.5 transition-colors duration-[var(--motion-duration-small)]',
            checked
              ? 'border-primary bg-primary'
              : 'border-border bg-surface-2',
            isReduced && checked ? 'justify-end' : 'justify-start',
          )}
        >
          <span
            ref={thumbRef}
            data-testid="toggle-thumb"
            className="block h-5 w-5 rounded-full bg-surface shadow-sm"
            style={
              isReduced
                ? undefined
                : {
                    transform: `translate3d(${checked ? THUMB_TRAVEL_PX : 0}px, 0, 0)`,
                  }
            }
          />
        </span>
      </button>

      <div className="flex flex-col pt-2">
        <label
          htmlFor={resolvedId}
          className="cursor-pointer text-sm font-semibold text-text"
        >
          {label}
        </label>
        {description ? (
          <span className="text-xs text-text-muted">{description}</span>
        ) : null}
      </div>
    </div>
  );
}
