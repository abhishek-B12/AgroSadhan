'use client';

import { useRef, type ReactNode } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { useLiquidIndicator } from '@/hooks/use-liquid-indicator';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface LiquidNavItem {
  key: string;
  href: string;
  label: string;
  active: boolean;
  count?: number;
  formattedCount?: string;
  icon?: ReactNode;
}

export interface LiquidNavProps {
  items: LiquidNavItem[];
  ariaLabel: string;
  className?: string;
  itemClassName?: string;
}

export function LiquidNav({
  items,
  ariaLabel,
  className,
  itemClassName,
}: LiquidNavProps) {
  const router = useRouter();
  const { isReduced, isLite } = useMotionPreference();
  const scrollRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  const activeKey = items.find((i) => i.active)?.key ?? items[0]?.key ?? '';
  const { stripHandlers } = useLiquidIndicator({
    activeKey,
    keyCount: items.length,
    isReduced,
    scrollRef,
    indicatorRef,
    itemRefs,
  });

  if (items.length === 0) return null;

  return (
    <nav aria-label={ariaLabel} className={cn('min-w-0 max-w-full', className)}>
      <div
        ref={scrollRef}
        {...stripHandlers}
        data-testid="liquid-nav-strip"
        className="no-scrollbar relative flex flex-nowrap items-center gap-1 overflow-x-auto rounded-md border border-border bg-surface-2 p-1"
      >
        <div
          ref={indicatorRef}
          data-testid="liquid-nav-indicator"
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute bottom-1 top-1 origin-left rounded-sm bg-surface shadow-sm"
        />

        {items.map((item) => {
          const displayCount =
            item.formattedCount ??
            (typeof item.count === 'number' ? String(item.count) : null);
          return (
            <Link
              key={item.key}
              ref={(el) => {
                itemRefs.current[item.key] = el;
              }}
              href={item.href}
              prefetch={false}
              onPointerEnter={() => router.prefetch(item.href)}
              onTouchStart={() => router.prefetch(item.href)}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                'relative z-10 inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-sm px-3.5 py-2 text-sm font-semibold',
                isLite
                  ? ''
                  : 'transition-colors duration-[var(--motion-duration-small)]',
                item.active ? 'text-primary' : 'text-text-muted hover:text-text',
                itemClassName,
              )}
            >
              {item.icon}
              <span>{item.label}</span>
              {displayCount !== null ? (
                <span className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-xs tabular-nums text-text-muted">
                  {displayCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
