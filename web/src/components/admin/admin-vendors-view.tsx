'use client';

import { ArrowRight, Info, ShieldBan, Store, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { Link } from '@/i18n/navigation';
import {
  formatLocaleNumber,
  normalizeDigits,
  type AppLocale,
} from '@/lib/formatters';
import type { AdminVendorSummary } from '@/lib/types/admin';
import { BulkRemoveFlaggedModal } from './bulk-remove-flagged-modal';
import { RevokeVerificationModal } from './revoke-verification-modal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import {
  ConsoleLedgerTable,
  LedgerStatusLabel,
} from '@/components/ui/ledger-list';
import { Select } from '@/components/ui/select';

export interface AdminVendorsViewProps {
  vendors: AdminVendorSummary[];
  locale: AppLocale;
}

function vendorStatusTone(status: AdminVendorSummary['verificationStatus']) {
  if (status === 'VERIFIED') return 'success' as const;
  if (status === 'PENDING_VERIFICATION') return 'warning' as const;
  if (status === 'REJECTED') return 'danger' as const;
  return 'neutral' as const;
}

export function AdminVendorsView({ vendors, locale }: AdminVendorsViewProps) {
  const t = useTranslations('admin.vendors');
  const router = useRouter();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [bulkTarget, setBulkTarget] = useState<AdminVendorSummary | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<AdminVendorSummary | null>(
    null,
  );

  const filtered = useMemo(() => {
    const q = normalizeDigits(search.trim().toLowerCase());
    return vendors.filter((v) => {
      if (statusFilter !== 'ALL' && v.verificationStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const hay = `${v.userId} ${v.businessName} ${v.ownerName ?? ''} ${v.panNumber ?? ''} ${v.ownerPhone ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [vendors, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-sm">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-text">{t('gapNoticeTitle')}</p>
          <p className="text-text-muted">{t('gapNoticeBody')}</p>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <Input
            aria-label={t('searchLabel')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
          />
          <Select
            aria-label={t('statusFilterLabel')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">{t('statuses.ALL')}</option>
            <option value="VERIFIED">{t('statuses.VERIFIED')}</option>
            <option value="PENDING_VERIFICATION">
              {t('statuses.PENDING_VERIFICATION')}
            </option>
            <option value="UNKNOWN">{t('statuses.UNKNOWN')}</option>
          </Select>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filtered.map((vendor) => {
              const canRevoke =
                vendor.verificationStatus === 'VERIFIED' ||
                vendor.verificationStatus === 'UNKNOWN';
              return (
                <Card key={vendor.userId} data-vendor-user-id={vendor.userId}>
                  <CardContent className="space-y-3 p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-text-muted">
                        #{vendor.userId}
                      </span>
                      <span className="font-semibold text-text">
                        {vendor.businessName}
                      </span>
                      <LedgerStatusLabel
                        label={t(`statuses.${vendor.verificationStatus}`)}
                        tone={vendorStatusTone(vendor.verificationStatus)}
                      />
                    </div>
                    <p className="font-mono text-xs text-text-muted">
                      {t('fields.pan')}: {vendor.panNumber ?? t('notAvailable')}
                    </p>
                    <p className="text-xs text-text-muted">
                      {t('fields.place')}:{' '}
                      {vendor.municipalityName ?? t('notAvailable')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/vendors/${vendor.userId}`}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-text"
                      >
                        <span>{t('actions.viewDetail')}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      {vendor.flaggedCount > 0 ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBulkTarget(vendor)}
                        >
                          {t('actions.removeFlagged', {
                            count: formatLocaleNumber(vendor.flaggedCount, locale, 0),
                          })}
                        </Button>
                      ) : null}
                      {canRevoke ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setRevokeTarget(vendor)}
                        >
                          {t('actions.revoke')}
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <ConsoleLedgerTable
            caption={t('searchLabel')}
            className="hidden md:block"
          >
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Business</th>
                <th scope="col">{t('fields.pan')}</th>
                <th scope="col">{t('fields.place')}</th>
                <th scope="col" className="text-right">Products</th>
                <th scope="col" className="text-right">Flagged</th>
                <th scope="col">{t('statusFilterLabel')}</th>
                <th scope="col" className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((vendor) => {
                const canRevoke =
                  vendor.verificationStatus === 'VERIFIED' ||
                  vendor.verificationStatus === 'UNKNOWN';
                return (
                  <tr
                    key={vendor.userId}
                    data-vendor-user-id={vendor.userId}
                    className="hover:bg-surface-2/60"
                  >
                    <td className="font-mono text-xs tabular-nums text-text-muted">
                      #{vendor.userId}
                    </td>
                    <td>
                      <Link
                        href={`/admin/vendors/${vendor.userId}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        {vendor.businessName}
                      </Link>
                    </td>
                    <td className="font-mono text-xs tabular-nums text-text">
                      {vendor.panNumber ?? t('notAvailable')}
                    </td>
                    <td className="text-text-muted">
                      {vendor.municipalityName
                        ? vendor.wardNumber !== null
                          ? `${vendor.municipalityName} (${t('wardPrefix')} ${vendor.wardNumber})`
                          : vendor.municipalityName
                        : t('notAvailable')}
                    </td>
                    <td className="text-right font-semibold tabular-nums text-text">
                      {formatLocaleNumber(vendor.productCount, locale, 0)}
                    </td>
                    <td className="text-right font-semibold tabular-nums text-danger">
                      {formatLocaleNumber(vendor.flaggedCount, locale, 0)}
                    </td>
                    <td className="whitespace-nowrap">
                      <LedgerStatusLabel
                        label={t(`statuses.${vendor.verificationStatus}`)}
                        tone={vendorStatusTone(vendor.verificationStatus)}
                      />
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {vendor.flaggedCount > 0 ? (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
                            onClick={() => setBulkTarget(vendor)}
                          >
                            {formatLocaleNumber(vendor.flaggedCount, locale, 0)}
                          </Button>
                        ) : null}
                        {canRevoke ? (
                          <Button
                            variant="danger"
                            size="sm"
                            leftIcon={<ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />}
                            onClick={() => setRevokeTarget(vendor)}
                          >
                            {t('actions.revoke')}
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </ConsoleLedgerTable>
        </>
      )}

      {bulkTarget ? (
        <BulkRemoveFlaggedModal
          key={`bulk-${bulkTarget.userId}`}
          open
          onClose={() => setBulkTarget(null)}
          vendorUserId={bulkTarget.userId}
          businessName={bulkTarget.businessName}
          flaggedCount={bulkTarget.flaggedCount}
          locale={locale}
          onCompleted={() => router.refresh()}
        />
      ) : null}

      {revokeTarget ? (
        <RevokeVerificationModal
          key={`vendor-revoke-${revokeTarget.userId}`}
          open
          onClose={() => setRevokeTarget(null)}
          userId={revokeTarget.userId}
          displayName={revokeTarget.businessName}
          role="VENDOR"
          locale={locale}
          onCompleted={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}
