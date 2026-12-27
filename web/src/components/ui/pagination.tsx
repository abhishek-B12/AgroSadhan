'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) {
  const tCommon = useTranslations('common');

  if (totalPages <= 1) {
    return null;
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav
      aria-label={tCommon('paginationLabel')}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3',
        className,
      )}
    >
      <p className="text-sm text-text-muted">
        {tCommon('pageOf', { page, total: totalPages })}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label={tCommon('previousPage')}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md border border-border bg-surface px-3 text-sm font-medium text-text hover:bg-surface-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{tCommon('previousPage')}</span>
        </button>

        {pages.map((pageNumber) => {
          const isCurrent = pageNumber === page;
          return (
            <button
              key={pageNumber}
              type="button"
              onClick={() => onPageChange(pageNumber)}
              aria-current={isCurrent ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border px-3 text-sm font-semibold cursor-pointer',
                isCurrent
                  ? 'border-primary bg-primary text-primary-contrast'
                  : 'border-border bg-surface text-text hover:bg-surface-2',
              )}
            >
              {pageNumber}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label={tCommon('nextPage')}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md border border-border bg-surface px-3 text-sm font-medium text-text hover:bg-surface-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="hidden sm:inline">{tCommon('nextPage')}</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
