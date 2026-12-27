'use client';

import { EyeOff, Sparkles, Zap } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useMotionPreference,
  type ResolvedMotionMode,
} from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export function MotionSwitch({
  className,
  compact = false,
  alwaysShowLabels = false,
}: {
  className?: string;
  compact?: boolean;
  alwaysShowLabels?: boolean;
}) {
  const tMotion = useTranslations('motion');
  const { resolvedMode, setPreference } = useMotionPreference();

  const options: Array<{
    value: ResolvedMotionMode;
    label: string;
    icon: typeof Sparkles;
  }> = [
    { value: 'full', label: tMotion('full'), icon: Sparkles },
    { value: 'reduced', label: tMotion('reduced'), icon: EyeOff },
    { value: 'lite', label: tMotion('lite'), icon: Zap },
  ];

  return (
    <div
      role="group"
      aria-label={tMotion('label')}
      className={cn(
        'inline-flex items-center rounded-md border border-border bg-surface-2 p-0.5',
        className,
      )}
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = resolvedMode === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setPreference(opt.value)}
            aria-pressed={active}
            aria-label={tMotion('choiceLabel', { mode: opt.label })}
            title={opt.label}
            data-motion-choice={opt.value}
            className={cn(
              'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-sm px-2 text-xs font-semibold transition-opacity cursor-pointer',
              active
                ? 'bg-surface text-primary shadow-sm'
                : 'text-text-muted hover:text-text',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span
              className={
                alwaysShowLabels
                  ? 'inline'
                  : compact
                    ? 'hidden 2xl:inline'
                    : 'hidden xl:inline'
              }
            >
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
