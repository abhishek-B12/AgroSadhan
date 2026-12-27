'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { CatalogScheme } from '@/lib/catalog';
import type { AppLocale } from '@/lib/formatters';
import { Pagination } from '@/components/ui/pagination';
import { buildSchemeCardLabels } from './catalog-labels';
import { SchemeCard } from './scheme-card';

export function PagedSchemeList({
  schemes,
  locale,
  nowMs,
  pageSize = 12,
}: {
  schemes: CatalogScheme[];
  locale: AppLocale;
  nowMs: number;
  pageSize?: number;
}) {
  const tSchemes = useTranslations('catalog.schemes');
  const labels = buildSchemeCardLabels(tSchemes, locale);
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(schemes.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const visible = schemes.slice(start, start + pageSize);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((scheme) => (
          <SchemeCard
            key={scheme.id}
            scheme={scheme}
            locale={locale}
            labels={labels}
            nowMs={nowMs}
          />
        ))}
      </div>

      <Pagination
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
}
