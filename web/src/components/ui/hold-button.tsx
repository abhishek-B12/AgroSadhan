'use client';

import { Check, ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

const HOLD_DURATION_MS = 600;
const REDUCED_MIN_ARM_MS = 500;
const REDUCED_ARM_EXPIRE_MS = 5000;

export type HoldState = 'idle' | 'holding' | 'armed' | 'confirmed';

export interface HoldButtonHandle {
  reset: () => void;
}

export interface HoldButtonProps {
  label: string;
  holdingLabel?: string;
  armedLabel?: string;
  confirmedLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  variant?: 'danger' | 'primary';
  durationMs?: number;
  resetKey?: string | number;
  className?: string;
  buttonClassName?: string;
}

export const HoldButton = forwardRef<HoldButtonHandle, HoldButtonProps>(
  function HoldButton(
    {
      label,
      holdingLabel,
      armedLabel,
      confirmedLabel,
      onConfirm,
      disabled = false,
      variant = 'danger',
      durationMs = HOLD_DURATION_MS,
      resetKey,
      className,
      buttonClassName,
    },
    ref,
  ) {
    const tKit = useTranslations('designKit.holdButton');
    const { isReduced } = useMotionPreference();
    const hintId = useId();

    const [holdState, setHoldState] = useState<HoldState>('idle');
    const [progress, setProgress] = useState(0);

    const progressRef = useRef(0);
    const rafRef = useRef<number | null>(null);
    const lastTsRef = useRef<number>(0);
    const dirRef = useRef<1 | -1 | 0>(0);
    const confirmedRef = useRef(false);
    const armedAtRef = useRef<number>(0);
    const armExpireTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const onConfirmRef = useRef(onConfirm);
    const prevResetKeyRef = useRef(resetKey);

    useEffect(() => {
      onConfirmRef.current = onConfirm;
    }, [onConfirm]);

    const clearArmTimer = useCallback(() => {
      if (armExpireTimerRef.current !== null) {
        clearTimeout(armExpireTimerRef.current);
        armExpireTimerRef.current = null;
      }
    }, []);

    const stopLoop = useCallback(() => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      dirRef.current = 0;
    }, []);

    const resetAll = useCallback(() => {
      stopLoop();
      clearArmTimer();
      confirmedRef.current = false;
      armedAtRef.current = 0;
      progressRef.current = 0;
      setProgress(0);
      setHoldState('idle');
    }, [clearArmTimer, stopLoop]);

    useImperativeHandle(ref, () => ({ reset: resetAll }), [resetAll]);

    useEffect(() => () => { stopLoop(); clearArmTimer(); }, [clearArmTimer, stopLoop]);

    useEffect(() => {
      if (prevResetKeyRef.current === resetKey) return;
      prevResetKeyRef.current = resetKey;
      resetAll();
    }, [resetAll, resetKey]);

    const runDirection = useCallback(
      (dir: 1 | -1) => {
        stopLoop();
        dirRef.current = dir;
        lastTsRef.current = performance.now();
        const tick = (now: number) => {
          if (dirRef.current === 0) return;
          const dt = lastTsRef.current ? Math.min(now - lastTsRef.current, 64) : 16;
          lastTsRef.current = now;
          const next = Math.min(1, Math.max(0, progressRef.current + (dt / durationMs) * dirRef.current));
          progressRef.current = next;
          setProgress(next);
          if (dirRef.current === 1 && next >= 1) {
            stopLoop();
            if (!confirmedRef.current) {
              confirmedRef.current = true;
              setHoldState('confirmed');
              onConfirmRef.current();
            }
            return;
          }
          if (dirRef.current === -1 && next <= 0) {
            stopLoop();
            setHoldState('idle');
            return;
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      },
      [durationMs, stopLoop],
    );

    const startHold = useCallback(() => {
      if (disabled || isReduced || confirmedRef.current) return;
      setHoldState('holding');
      runDirection(1);
    }, [disabled, isReduced, runDirection]);

    const cancelHold = useCallback(() => {
      if (isReduced || confirmedRef.current) return;
      if (progressRef.current <= 0) {
        stopLoop();
        setHoldState('idle');
        return;
      }
      setHoldState('idle');
      runDirection(-1);
    }, [isReduced, runDirection, stopLoop]);

    const triggerReducedStep = useCallback(() => {
      if (disabled || confirmedRef.current) return;
      if (holdState === 'armed') {
        if (performance.now() - armedAtRef.current < REDUCED_MIN_ARM_MS) {
          return;
        }
        clearArmTimer();
        confirmedRef.current = true;
        setHoldState('confirmed');
        onConfirmRef.current();
        return;
      }
      clearArmTimer();
      armedAtRef.current = performance.now();
      setHoldState('armed');
      armExpireTimerRef.current = setTimeout(() => {
        armExpireTimerRef.current = null;
        armedAtRef.current = 0;
        if (!confirmedRef.current) {
          setHoldState('idle');
        }
      }, REDUCED_ARM_EXPIRE_MS);
    }, [clearArmTimer, disabled, holdState]);

    const activeText =
      holdState === 'confirmed'
        ? (confirmedLabel ?? tKit('confirmed'))
        : holdState === 'armed'
          ? (armedLabel ?? tKit('armedPrompt'))
          : holdState === 'holding'
            ? (holdingLabel ?? tKit('holding'))
            : label;

    const showCheckIcon = variant === 'primary' || holdState === 'confirmed';

    return (
      <div className={cn('inline-flex flex-col items-start gap-1', className)}>
        <button
          type="button"
          disabled={disabled}
          data-hold-state={holdState}
          aria-label={label}
          aria-describedby={hintId}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={() => { if (!isReduced) startHold(); }}
          onPointerUp={() => { if (!isReduced) cancelHold(); }}
          onPointerLeave={() => { if (!isReduced && holdState === 'holding') cancelHold(); }}
          onPointerCancel={() => { if (!isReduced) cancelHold(); }}
          onClick={() => {
            if (confirmedRef.current || holdState === 'confirmed') return;
            if (isReduced) triggerReducedStep();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && holdState === 'armed' && !confirmedRef.current) {
              e.preventDefault();
              resetAll();
              return;
            }
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              if (confirmedRef.current) return;
              if (isReduced) triggerReducedStep();
              else startHold();
            }
          }}
          onKeyUp={(e) => {
            if (!isReduced && (e.key === ' ' || e.key === 'Enter')) {
              e.preventDefault();
              cancelHold();
            }
          }}
          onBlur={() => {
            if (confirmedRef.current) return;
            if (holdState === 'holding') {
              cancelHold();
            } else if (holdState === 'armed') {
              clearArmTimer();
              armedAtRef.current = 0;
              setHoldState('idle');
            }
          }}
          className={cn(
            'relative inline-flex min-h-[44px] touch-none items-center justify-center gap-2 overflow-hidden rounded-md border px-4 py-2 text-sm font-semibold select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-55',
            variant === 'danger'
              ? 'border-danger/40 bg-danger-soft text-danger'
              : 'border-primary/40 bg-accent-soft text-primary',
            holdState === 'confirmed'
              ? 'border-success bg-success-soft text-success'
              : '',
            buttonClassName,
          )}
        >
          {!isReduced ? (
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-0 origin-left',
                variant === 'danger' ? 'bg-danger/25' : 'bg-primary/25',
              )}
              style={{
                transform: `scaleX(${progress})`,
                opacity: progress > 0 ? 1 : 0,
              }}
            />
          ) : null}
          <span className="relative z-10 inline-flex items-center gap-2">
            {showCheckIcon ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{activeText}</span>
          </span>
        </button>

        <span id={hintId} className="sr-only">
          {isReduced ? tKit('reducedHint') : tKit('holdHint')}
        </span>

        <span role="status" aria-live="polite" className="sr-only">
          {holdState === 'confirmed'
            ? tKit('confirmedAnnouncement')
            : holdState === 'armed'
              ? tKit('armedAnnouncement')
              : ''}
        </span>
      </div>
    );
  },
);
