'use client';

import { FolderKanban, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import type { AppLocale } from '@/lib/formatters';
import {
  isPhoneNotVerifiedError,
  updateSchemeStatus,
} from '@/lib/officer-client';
import type {
  OfficerPagination,
  OfficerScheme,
  OfficerSchemeStatus,
} from '@/lib/types/officer';
import { Card, CardContent, EmptyState, useToast } from '@/components/ui';
import { UrlPagination } from '@/components/catalog/url-pagination';
import { OfficerPhoneBlockedNotice } from './officer-phone-blocked';
import { OfficerSchemeCard } from './officer-scheme-card';
import { OfficerSchemesLedgerTable } from './officer-schemes-ledger-table';
import { SchemeStatusModal } from './scheme-status-modal';

export interface OfficerSchemesListProps {
  initialItems: OfficerScheme[];
  pagination: OfficerPagination;
  statusFilter: OfficerSchemeStatus | 'ALL';
  municipalityParam?: number;
  locale: AppLocale;
}

const STATUS_OPTIONS: ReadonlyArray<OfficerSchemeStatus | 'ALL'> = [
  'ALL',
  'ACTIVE',
  'CLOSED',
  'DRAFT',
];

export function OfficerSchemesList({
  initialItems,
  pagination,
  statusFilter,
  municipalityParam,
  locale,
}: OfficerSchemesListProps) {
  const tSchemes = useTranslations('officer.schemes');
  const { toast } = useToast();
  const pathname = usePathname();
  const router = useRouter();

  const [prevInitial, setPrevInitial] = useState(initialItems);
  const [items, setItems] = useState<OfficerScheme[]>(initialItems);
  const [modalTarget, setModalTarget] = useState<{
    scheme: OfficerScheme;
    nextStatus: OfficerSchemeStatus;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [phoneBlockedMsg, setPhoneBlockedMsg] = useState<string | null>(null);

  if (initialItems !== prevInitial) {
    setPrevInitial(initialItems);
    setItems(initialItems);
  }

  if (phoneBlockedMsg) {
    return <OfficerPhoneBlockedNotice apiMessage={phoneBlockedMsg} />;
  }

  const handleStatusTab = (nextStatus: OfficerSchemeStatus | 'ALL') => {
    const params = new URLSearchParams();
    if (municipalityParam) {
      params.set('municipalityId', String(municipalityParam));
    }
    if (nextStatus !== 'ALL') {
      params.set('status', nextStatus);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleConfirmStatus = async () => {
    if (!modalTarget) return;
    setSubmitting(true);
    setModalError(null);
    const { scheme, nextStatus } = modalTarget;

    try {
      await updateSchemeStatus(scheme.id, nextStatus);
      setItems((prev) => {
        const updated = prev.map((row) =>
          row.id === scheme.id ? { ...row, status: nextStatus } : row,
        );
        return statusFilter === 'ALL'
          ? updated
          : updated.filter((row) => row.status === statusFilter);
      });
      setModalTarget(null);
      toast({
        variant: 'success',
        title: tSchemes(`statusUpdatedToast.${nextStatus}`),
      });
      router.refresh();
    } catch (error) {
      if (isPhoneNotVerifiedError(error)) {
        setModalTarget(null);
        setPhoneBlockedMsg((error as ApiError).message);
        return;
      }
      const msg =
        error instanceof ApiError ? error.message : tSchemes('statusError');
      setModalError(msg);
      toast({ variant: 'danger', title: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const createHref = municipalityParam
    ? `/officer/schemes/new?municipalityId=${municipalityParam}`
    : '/officer/schemes/new';

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label={tSchemes('filterLabel')}
            className="flex flex-wrap gap-2"
          >
            {STATUS_OPTIONS.map((option) => {
              const selected = statusFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleStatusTab(option)}
                  className={cn(
                    'inline-flex min-h-[44px] items-center rounded-md border px-3.5 text-sm font-semibold cursor-pointer transition-colors',
                    selected
                      ? 'border-primary bg-primary text-primary-contrast'
                      : 'border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text',
                  )}
                >
                  {tSchemes(`statusTabs.${option}`)}
                </button>
              );
            })}
          </div>

          <Link
            href={createHref}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{tSchemes('createButton')}</span>
          </Link>
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title={tSchemes('emptyTitle')}
          description={tSchemes('emptyDescription')}
          action={
            <Link
              href={createHref}
              className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
            >
              {tSchemes('createButton')}
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {items.map((scheme) => (
              <OfficerSchemeCard
                key={scheme.id}
                scheme={scheme}
                municipalityParam={municipalityParam}
                locale={locale}
                onSelectStatusAction={(nextStatus) => {
                  setModalError(null);
                  setModalTarget({ scheme, nextStatus });
                }}
              />
            ))}
          </div>

          <OfficerSchemesLedgerTable
            items={items}
            municipalityParam={municipalityParam}
            locale={locale}
            onStatusAction={(scheme, nextStatus) => {
              setModalError(null);
              setModalTarget({ scheme, nextStatus });
            }}
          />

          <UrlPagination
            page={pagination.page}
            totalPages={pagination.totalPages}
          />
        </>
      )}

      {modalTarget ? (
        <SchemeStatusModal
          open
          scheme={modalTarget.scheme}
          targetStatus={modalTarget.nextStatus}
          submitting={submitting}
          apiError={modalError}
          onClose={() => setModalTarget(null)}
          onConfirm={handleConfirmStatus}
        />
      ) : null}
    </div>
  );
}
