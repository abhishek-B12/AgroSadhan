'use client';

import { AlertCircle, Check } from 'lucide-react';
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';
import { Spinner } from './spinner';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonMorphStatus = 'idle' | 'loading' | 'success' | 'error';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  morphStatus?: ButtonMorphStatus;
  leftIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-contrast hover:bg-primary-hover border border-transparent shadow-sm',
  secondary: 'bg-surface-2 text-text hover:bg-border/60 border border-border',
  outline: 'bg-transparent text-text border border-border hover:bg-surface-2',
  ghost:
    'bg-transparent text-text border border-transparent hover:bg-surface-2',
  danger:
    'bg-danger text-white dark:text-bg hover:opacity-90 border border-transparent shadow-sm',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-3 py-2 text-sm',
  md: 'min-h-[44px] px-4 py-2.5 text-base',
  lg: 'min-h-[48px] px-5 py-3 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  morphStatus,
  disabled = false,
  leftIcon,
  type = 'button',
  className,
  children,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  ...props
}: ButtonProps) {
  const { isReduced } = useMotionPreference();
  const [pressed, setPressed] = useState(false);

  const effectiveStatus: ButtonMorphStatus =
    morphStatus ?? (loading ? 'loading' : 'idle');
  const isBusy = effectiveStatus === 'loading';
  const isDisabled = disabled || isBusy;

  const iconNode =
    effectiveStatus === 'loading' ? (
      <Spinner size="sm" />
    ) : effectiveStatus === 'success' ? (
      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
    ) : effectiveStatus === 'error' ? (
      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
    ) : (
      leftIcon
    );

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isBusy || undefined}
      data-morph-status={effectiveStatus}
      onPointerDown={(e) => {
        if (!isDisabled) setPressed(true);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        setPressed(false);
        onPointerUp?.(e);
      }}
      onPointerLeave={(e) => {
        setPressed(false);
        onPointerLeave?.(e);
      }}
      onPointerCancel={(e) => {
        setPressed(false);
        onPointerCancel?.(e);
      }}
      style={
        pressed
          ? isReduced
            ? { opacity: 0.85 }
            : { transform: 'scale(0.96)' }
          : undefined
      }
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-55',
        isReduced
          ? 'transition-opacity duration-[var(--motion-duration-press)]'
          : 'transition-[transform,background-color,border-color,opacity] duration-[var(--motion-duration-press)] ease-[var(--motion-ease-press)]',
        effectiveStatus === 'success' && variant === 'primary' ? 'bg-success' : '',
        effectiveStatus === 'error' && variant !== 'danger'
          ? 'border-danger text-danger bg-danger-soft/40'
          : VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...props}
    >
      {iconNode}
      <span>{children}</span>
    </button>
  );
}
