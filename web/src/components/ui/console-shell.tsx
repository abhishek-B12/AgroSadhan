'use client';

import type { ReactNode } from 'react';
import { LiquidNav, type LiquidNavItem } from '@/components/ui/liquid-nav';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export interface ConsoleNavItem {
  key: string;
  href: string;
  label: string;
  active: boolean;
  count?: number;
  formattedCount?: string;
}

export function ConsoleRailNav({
  items,
  ariaLabel,
  footerLink,
  className,
}: {
  items: ConsoleNavItem[];
  ariaLabel: string;
  footerLink?: { href: string; label: string };
  className?: string;
}) {
  const liquidItems: LiquidNavItem[] = items.map((item) => ({
    key: item.key,
    href: item.href,
    label: item.label,
    active: item.active,
    count: item.count,
    formattedCount: item.formattedCount,
  }));

  return (
    <div data-print-hide className={cn('print:hidden', className)}>
      {/* Phones: LiquidNav horizontal strip */}
      <div className="border-b border-border bg-surface px-4 py-2 lg:hidden">
        <LiquidNav items={liquidItems} ariaLabel={ariaLabel} />
      </div>

      {/* Wide screens: left rail of plain text links with counts */}
      <nav
        aria-label={ariaLabel}
        className="hidden h-full w-52 shrink-0 flex-col gap-0.5 border-r border-border bg-bg py-6 pr-4 lg:flex"
      >
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.active ? 'page' : undefined}
            className={cn(
              'flex min-h-[40px] items-center justify-between gap-2 rounded-[4px] px-2.5 text-sm underline-offset-4',
              item.active
                ? 'bg-surface-2 font-semibold text-primary'
                : 'font-medium text-text-muted hover:bg-surface-2/60 hover:text-text hover:underline',
            )}
          >
            <span className="truncate">{item.label}</span>
            {item.formattedCount ??
            (typeof item.count === 'number' ? String(item.count) : null) ? (
              <span className="font-mono text-xs tabular-nums text-text-muted">
                {item.formattedCount ?? item.count}
              </span>
            ) : null}
          </Link>
        ))}

        {footerLink ? (
          <div className="mt-4 border-t border-border pt-3">
            <Link
              href={footerLink.href}
              className="flex min-h-[36px] items-center px-2.5 text-xs font-medium text-text-muted underline-offset-4 hover:text-text hover:underline"
            >
              {footerLink.label}
            </Link>
          </div>
        ) : null}
      </nav>
    </div>
  );
}

export function ConsolePageHeader({
  title,
  statusLine,
  contextControl,
  primaryAction,
  className,
}: {
  title: string;
  statusLine?: string;
  contextControl?: ReactNode;
  primaryAction?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-2xl font-semibold leading-tight text-text sm:text-3xl">
            {title}
          </h1>
          {contextControl}
        </div>
        {statusLine ? (
          <p className="text-sm text-text-muted">{statusLine}</p>
        ) : null}
      </div>
      {primaryAction ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {primaryAction}
        </div>
      ) : null}
    </header>
  );
}
