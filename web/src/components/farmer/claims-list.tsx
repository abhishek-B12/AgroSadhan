'use client';

import { ClipboardList, FileCheck2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { ClaimStatus, FarmerClaim } from '@/lib/types/farmer';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LedgerTable } from '@/components/ui/identity-assets';
import { LiquidNav, type LiquidNavItem } from '@/components/ui/liquid-nav';
import { Pagination } from '@/components/ui/pagination';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { RubberStamp } from '@/components/ui/rubber-stamp';
import { claimStatusKey } from './status-badges';

type FilterTab = 'ALL' | ClaimStatus;
const PAGE_SIZE = 10;

export interface ClaimsListProps {
  claims: FarmerClaim[];
  initialStatus?: FilterTab;
  locale: AppLocale;
}

export function ClaimsList({
  claims,
  initialStatus = 'ALL',
  locale,
}: ClaimsListProps) {
  const tClaims = useTranslations('farmer.claims');
  const tFarmer = useTranslations('farmer');
  const tCommon = useTranslations('common');

  const [prevStatus, setPrevStatus] = useState<FilterTab>(initialStatus);
  const [page, setPage] = useState(1);

  if (initialStatus !== prevStatus) {
    setPrevStatus(initialStatus);
    setPage(1);
  }
  const activeTab = initialStatus;

  const pendingClaims = claims.filter((c) => c.status === 'PENDING');
  const approvedClaims = claims.filter((c) => c.status === 'APPROVED');
  const rejectedClaims = claims.filter((c) => c.status === 'REJECTED');

  const navItems: LiquidNavItem[] = [
    {
      key: 'ALL',
      href: '/farmer/claims',
      label: tClaims('tabs.all'),
      active: activeTab === 'ALL',
      formattedCount: formatLocaleNumber(claims.length, locale),
    },
    {
      key: 'PENDING',
      href: '/farmer/claims?status=PENDING',
      label: tClaims('tabs.pending'),
      active: activeTab === 'PENDING',
      formattedCount: formatLocaleNumber(pendingClaims.length, locale),
    },
    {
      key: 'APPROVED',
      href: '/farmer/claims?status=APPROVED',
      label: tClaims('tabs.approved'),
      active: activeTab === 'APPROVED',
      formattedCount: formatLocaleNumber(approvedClaims.length, locale),
    },
    {
      key: 'REJECTED',
      href: '/farmer/claims?status=REJECTED',
      label: tClaims('tabs.rejected'),
      active: activeTab === 'REJECTED',
      formattedCount: formatLocaleNumber(rejectedClaims.length, locale),
    },
  ];

  const filtered =
    activeTab === 'ALL' ? claims : claims.filter((c) => c.status === activeTab);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paged = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  return (
    <div className="space-y-5">
      <LiquidNav
        items={navItems}
        ariaLabel={tClaims('tabsLabel')}
        itemClassName="min-h-[48px]"
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title={tClaims('emptyTitle')}
          description={tClaims('emptyDescription')}
          action={
            <Link
              href="/subsidies"
              className="inline-flex min-h-[48px] items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
            >
              {tClaims('browseSchemesAction')}
            </Link>
          }
        />
      ) : (
        <>
          <LedgerTable caption={tClaims('tableCaption')} className="hidden md:block">
            <thead>
              <tr>
                <th>{tClaims('colScheme')}</th>
                <th>{tClaims('colMunicipality')}</th>
                <th>{tClaims('colUnits')}</th>
                <th>{tClaims('colStatus')}</th>
                <th>{tClaims('colApplied')}</th>
                <th>{tClaims('colDecision')}</th>
                <th>{tClaims('colAction')}</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((claim) => (
                <tr key={claim.id} className="align-top">
                  <td>
                    <Link
                      href={`/subsidies/${claim.schemeId}`}
                      className="inline-flex min-h-[48px] items-center font-semibold text-text hover:text-primary"
                    >
                      {claim.scheme.title}
                    </Link>
                    {claim.status === 'REJECTED' && claim.rejectionReason ? (
                      <p className="mt-1 text-xs text-danger">
                        {tClaims('reasonPrefix')}: {claim.rejectionReason}
                      </p>
                    ) : null}
                  </td>
                  <td className="text-text-muted">
                    {claim.scheme.municipality?.name ?? '—'}
                  </td>
                  <td className="tabular-nums text-text">
                    {formatLocaleNumber(claim.requestedUnits, locale)}{' '}
                    {claim.scheme.unit?.symbol ?? tCommon('unitsFallback')}
                  </td>
                  <td>
                    <RubberStamp
                      status={claim.status}
                      date={claim.verifiedAt ?? claim.appliedDate}
                      label={tFarmer(claimStatusKey(claim.status))}
                      locale={locale}
                    />
                  </td>
                  <td className="text-text-muted">
                    <BsDateDisplay value={claim.appliedDate} locale={locale} />
                  </td>
                  <td className="text-text-muted">
                    {claim.verifiedAt ? (
                      <BsDateDisplay value={claim.verifiedAt} locale={locale} />
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    {claim.status === 'APPROVED' ? (
                      <Link
                        href={`/farmer/claims/${claim.id}/voucher`}
                        className="inline-flex min-h-[48px] items-center gap-1.5 font-semibold text-primary hover:underline"
                      >
                        <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                        <span>{tClaims('viewVoucherLink')}</span>
                      </Link>
                    ) : (
                      <span className="text-xs text-text-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </LedgerTable>

          <ul className="space-y-3 md:hidden">
            {paged.map((claim) => (
              <li key={claim.id}>
                <Card>
                  <CardContent className="space-y-3 p-4 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Link
                        href={`/subsidies/${claim.schemeId}`}
                        className="inline-flex min-h-[48px] items-center font-bold text-text hover:text-primary"
                      >
                        {claim.scheme.title}
                      </Link>
                      <RubberStamp
                        status={claim.status}
                        date={claim.verifiedAt ?? claim.appliedDate}
                        label={tFarmer(claimStatusKey(claim.status))}
                        locale={locale}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs text-text-muted">
                      <span>{claim.scheme.municipality?.name ?? '—'}</span>
                      <span className="text-right font-mono font-semibold tabular-nums text-text">
                        {formatLocaleNumber(claim.requestedUnits, locale)}{' '}
                        {claim.scheme.unit?.symbol ?? tCommon('unitsFallback')}
                      </span>
                      <span>
                        {tClaims('colApplied')}:{' '}
                        <BsDateDisplay value={claim.appliedDate} locale={locale} inline />
                      </span>
                      <span className="text-right">
                        {tClaims('colDecision')}:{' '}
                        {claim.verifiedAt ? (
                          <BsDateDisplay value={claim.verifiedAt} locale={locale} inline />
                        ) : (
                          '—'
                        )}
                      </span>
                    </div>

                    {claim.status === 'REJECTED' && claim.rejectionReason ? (
                      <p className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-text">
                        <strong>{tClaims('reasonPrefix')}:</strong>{' '}
                        {claim.rejectionReason}
                      </p>
                    ) : null}

                    {claim.status === 'APPROVED' ? (
                      <Link
                        href={`/farmer/claims/${claim.id}/voucher`}
                        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-sm font-semibold text-primary hover:border-primary"
                      >
                        <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                        <span>{tClaims('viewVoucherLink')}</span>
                      </Link>
                    ) : null}
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>

          <Pagination
            page={safePage}
            totalPages={totalPages}
            onPageChange={setPage}
            className="[&_button]:min-h-[48px]"
          />
        </>
      )}
    </div>
  );
}
