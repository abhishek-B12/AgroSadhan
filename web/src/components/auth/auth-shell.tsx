'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export interface AuthErrorItem {
  field: string;
  message: string;
}

export interface AuthErrorSummary {
  message: string;
  items?: AuthErrorItem[];
}

export interface AuthStatusBanner {
  variant: 'success' | 'info' | 'warning';
  message: string;
}

export interface AuthFooterLink {
  href: string;
  label: string;
}

export interface AuthShellProps {
  title: string;
  subtitle: string;
  maxWidth?: 'md' | 'lg';
  autoFocusSummary?: boolean;
  errorSummary?: AuthErrorSummary | null;
  errorTrigger?: number;
  statusBanner?: AuthStatusBanner | null;
  footerLinks?: AuthFooterLink[];
  children: ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  maxWidth = 'md',
  autoFocusSummary = true,
  errorSummary,
  errorTrigger = 0,
  statusBanner,
  footerLinks = [],
  children,
}: AuthShellProps) {
  const tShell = useTranslations('auth.shell');
  const tFooter = useTranslations('footer');
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocusSummary && errorSummary && errorTrigger > 0) {
      alertRef.current?.focus();
    }
  }, [autoFocusSummary, errorSummary, errorTrigger]);

  return (
    <div
      className={cn(
        'mx-auto px-4 py-10 sm:px-6 sm:py-14',
        maxWidth === 'lg' ? 'max-w-5xl' : 'max-w-4xl',
      )}
    >
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
        <aside className="space-y-4 border-t-[1.5px] border-text pt-4 text-sm text-text-muted lg:sticky lg:top-20">
          <p className="font-display text-lg font-semibold text-text">
            {tShell('noteHeading')}
          </p>
          <p className="leading-relaxed">{tShell('noteBody')}</p>
          <ul className="space-y-1.5 border-t border-border pt-3 text-text">
            <li>{tShell('noteItem1')}</li>
            <li>{tShell('noteItem2')}</li>
            <li>{tShell('noteItem3')}</li>
          </ul>
          <div className="border-t border-border pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
              {tFooter('helplineTitle')}
            </p>
            <p className="mt-0.5 font-mono text-base font-semibold tabular-nums text-text">
              {tFooter('helplineNumber')}
            </p>
            <p className="text-xs text-text-muted">{tFooter('helplineHours')}</p>
          </div>
        </aside>

        <div className="space-y-6">
          <div className="space-y-1.5 border-b border-border pb-4">
            <h1 className="font-display text-2xl font-semibold text-text sm:text-3xl">
              {title}
            </h1>
            <p className="text-sm text-text-muted">{subtitle}</p>
          </div>

          {statusBanner ? (
            <div
              role="status"
              className={cn(
                'rounded-[4px] border px-3.5 py-2.5 text-sm',
                statusBanner.variant === 'success'
                  ? 'border-success/40 bg-success-soft text-text'
                  : statusBanner.variant === 'warning'
                    ? 'border-warning/40 bg-warning-soft text-text'
                    : 'border-info/40 bg-info-soft text-text',
              )}
            >
              {statusBanner.message}
            </div>
          ) : null}

          {errorSummary ? (
            <div
              ref={alertRef}
              role="alert"
              tabIndex={-1}
              className="rounded-[4px] border border-danger/50 bg-danger-soft px-3.5 py-2.5 text-sm text-text focus:outline-none focus:ring-2 focus:ring-danger"
            >
              <p className="font-medium text-danger">{errorSummary.message}</p>
              {errorSummary.items && errorSummary.items.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-text">
                  {errorSummary.items.map((item) => (
                    <li key={`${item.field}-${item.message}`}>
                      {item.message}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div>{children}</div>

          {footerLinks.length > 0 ? (
            <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-4 text-sm">
              {footerLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
