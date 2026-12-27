import { ArrowLeft, Lock } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { parsePositiveIntParam } from '@/lib/catalog-query';
import { getClaimVoucher } from '@/lib/farmer';
import type { AppLocale } from '@/lib/formatters';
import { requireRole } from '@/lib/guards';
import { buildPageMetadata } from '@/lib/metadata';
import { Card, CardContent } from '@/components/ui/card';
import { PrintVoucherButton } from '@/components/farmer/print-voucher-button';
import { VoucherSheet } from '@/components/farmer/voucher-sheet';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: rawId } = await params;
  const claimId = parsePositiveIntParam(rawId);
  if (!claimId) {
    notFound();
  }
  const tVoucher = await getTranslations({
    locale,
    namespace: 'farmer.voucher',
  });
  return buildPageMetadata({
    locale,
    path: `/farmer/claims/${claimId}/voucher`,
    title: tVoucher('metaTitle'),
    description: tVoucher('metaDescription'),
  });
}

export default async function ClaimVoucherPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: rawId } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const claimId = parsePositiveIntParam(rawId);
  if (!claimId) {
    notFound();
  }

  await requireRole(['FARMER'], `/farmer/claims/${claimId}/voucher`);

  const [lookup, tVoucher] = await Promise.all([
    getClaimVoucher(claimId),
    getTranslations('farmer.voucher'),
  ]);

  if (lookup.kind === 'not_found') {
    notFound();
  }

  if (lookup.kind === 'not_approved' || lookup.kind === 'forbidden') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Card>
          <CardContent className="space-y-4 p-6">
            <div className="flex items-start gap-3">
              <Lock
                className="mt-0.5 h-5 w-5 shrink-0 text-warning"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h1 className="text-xl font-bold text-text">
                  {tVoucher('unavailableHeading')}
                </h1>
                <p className="text-sm text-text-muted">{lookup.message}</p>
              </div>
            </div>
            <Link
              href="/farmer/claims"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-surface-2 px-4 text-sm font-semibold text-text hover:border-primary hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{tVoucher('backToClaims')}</span>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
      <div
        data-print-hide
        className="flex flex-wrap items-center justify-between gap-3 print:hidden"
      >
        <Link
          href="/farmer/claims"
          className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-border bg-surface px-4 text-sm font-semibold text-text hover:border-primary hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{tVoucher('backToClaims')}</span>
        </Link>
        <PrintVoucherButton />
      </div>

      <VoucherSheet voucher={lookup.voucher} locale={appLocale} />
    </div>
  );
}
