'use client';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
}

export function CopyButton({ value, label, className }: CopyButtonProps) {
  const tKit = useTranslations('designKit.copyButton');
  const { resolvedMode } = useMotionPreference();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback noop if clipboard API unavailable
    }
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1800);
  };

  const allowBlur = resolvedMode === 'full';
  const buttonText = copied ? tKit('copied') : (label ?? tKit('copy'));

  return (
    <div className={cn('relative inline-flex items-center', className)}>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={label ?? tKit('copy')}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-text hover:bg-surface-2 cursor-pointer"
      >
        <span className="relative inline-flex h-4 w-4 items-center justify-center">
          <Copy
            aria-hidden="true"
            className={cn(
              'h-4 w-4 transition-[opacity,filter] duration-[var(--motion-duration-small)]',
              copied
                ? allowBlur
                  ? 'opacity-0 blur-[2px]'
                  : 'opacity-0'
                : 'opacity-100 blur-0',
            )}
          />
          <Check
            aria-hidden="true"
            className={cn(
              'absolute inset-0 h-4 w-4 text-success transition-[opacity,filter] duration-[var(--motion-duration-small)]',
              copied
                ? 'opacity-100 blur-0'
                : allowBlur
                  ? 'opacity-0 blur-[2px]'
                  : 'opacity-0',
            )}
          />
        </span>
        <span>{buttonText}</span>
      </button>

      {copied ? (
        <span
          role="tooltip"
          className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm border border-border bg-text px-2.5 py-1 text-xs font-medium text-surface shadow-sm"
        >
          {tKit('tooltip')}
        </span>
      ) : null}

      <span role="status" aria-live="polite" className="sr-only">
        {copied ? tKit('announced') : ''}
      </span>
    </div>
  );
}
