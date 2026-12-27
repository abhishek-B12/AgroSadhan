'use client';

import { Calculator } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatMoney, type AppLocale } from '@/lib/formatters';
import { calculateSchemePreview } from '@/lib/officer-normalizers';
import { Badge, Card, CardContent } from '@/components/ui';

export interface SchemePreviewCardProps {
  subsidyPercentage?: number | null;
  maxAmount?: number | null;
  standardPrice?: number | null;
  locale: AppLocale;
}

export function SchemePreviewCard({
  subsidyPercentage,
  maxAmount,
  standardPrice,
  locale,
}: SchemePreviewCardProps) {
  const tNew = useTranslations('officer.schemeCreate');

  const preview = calculateSchemePreview({
    subsidyPercentage,
    maxAmount,
    standardPrice,
  });

  return (
    <Card className="border-primary/25 bg-surface-2">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-text">
            <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{tNew('previewHeading')}</span>
          </h2>
          {preview.hasBenchmark ? (
            <Badge variant="info">{tNew('estimateBadge')}</Badge>
          ) : null}
        </div>

        {preview.hasBenchmark &&
        preview.grantPerUnit !== null &&
        preview.farmerPayPerUnit !== null ? (
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-md border border-border bg-surface p-3">
              <p className="text-xs text-text-muted">
                {tNew('previewGrantPerUnit')}
              </p>
              <p className="text-lg font-extrabold text-primary">
                {formatMoney(preview.grantPerUnit, locale)}
              </p>
            </div>
            <div className="rounded-md border border-border bg-surface p-3">
              <p className="text-xs text-text-muted">
                {tNew('previewFarmerPayPerUnit')}
              </p>
              <p className="text-lg font-extrabold text-text">
                {formatMoney(preview.farmerPayPerUnit, locale)}
              </p>
            </div>
          </div>
        ) : (
          <p className="rounded-md border border-border bg-surface px-3.5 py-2.5 text-sm font-medium text-text-muted">
            {tNew('amountDependsOnMunicipality')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
