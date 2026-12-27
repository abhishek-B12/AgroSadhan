'use client';

import { FileCheck2, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { dispatchNotificationsUpdated } from '@/lib/farmer-client';
import type { AppLocale } from '@/lib/formatters';
import {
  isPhoneNotVerifiedError,
  reviewVerification,
} from '@/lib/officer-client';
import { checkRequiredAccountDocuments } from '@/lib/officer-normalizers';
import type { PendingVerificationWithDocs } from '@/lib/types/officer';
import {
  Card,
  CardContent,
  EmptyState,
  Input,
  useToast,
} from '@/components/ui';
import { OfficerPhoneBlockedNotice } from './officer-phone-blocked';
import { RejectedVerificationsTable } from './rejected-verifications-table';
import { VerificationAccountCard } from './verification-account-card';
import { VerificationReviewModal } from './verification-review-modal';
import { VerificationsLedgerTable } from './verifications-ledger-table';

export interface VerificationsQueueProps {
  initialItems: PendingVerificationWithDocs[];
  initialRejectedItems?: PendingVerificationWithDocs[];
  locale: AppLocale;
}

type RoleFilter = 'all' | 'FARMER' | 'VENDOR';
type StatusTab = 'pending' | 'rejected';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function VerificationsQueue({
  initialItems,
  initialRejectedItems = [],
  locale,
}: VerificationsQueueProps) {
  const tVerif = useTranslations('officer.verifications');
  const { toast } = useToast();
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);

  const [statusTab, setStatusTab] = useState<StatusTab>('pending');
  const [prevInitial, setPrevInitial] = useState(initialItems);
  const [prevRejected, setPrevRejected] = useState(initialRejectedItems);
  const [pendingItems, setPendingItems] = useState<PendingVerificationWithDocs[]>(initialItems);
  const [rejectedItems, setRejectedItems] = useState<PendingVerificationWithDocs[]>(initialRejectedItems);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const [modalTarget, setModalTarget] = useState<{
    entry: PendingVerificationWithDocs;
    mode: 'verify' | 'reject';
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [phoneBlockedMsg, setPhoneBlockedMsg] = useState<string | null>(null);

  if (initialItems !== prevInitial) {
    setPrevInitial(initialItems);
    setPendingItems(initialItems);
  }
  if (initialRejectedItems !== prevRejected) {
    setPrevRejected(initialRejectedItems);
    setRejectedItems(initialRejectedItems);
  }

  const activeSource = statusTab === 'pending' ? pendingItems : rejectedItems;

  const filteredItems = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return activeSource.filter(({ account }) => {
      if (roleFilter !== 'all' && account.role !== roleFilter) return false;
      if (query && !account.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [activeSource, roleFilter, searchText]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (modalTarget || isTypingTarget(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === '/') {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (filteredItems.length === 0) return;
      if (event.key === 'j') {
        event.preventDefault();
        setFocusedIndex((prev) => Math.min(filteredItems.length - 1, prev + 1));
      } else if (event.key === 'k') {
        event.preventDefault();
        setFocusedIndex((prev) => (prev <= 0 ? 0 : prev - 1));
      } else if (event.key === 'Enter' && focusedIndex >= 0 && filteredItems[focusedIndex]) {
        event.preventDefault();
        const entry = filteredItems[focusedIndex];
        const docCheck = checkRequiredAccountDocuments(entry.account.role, entry.documents);
        setModalError(null);
        setModalTarget({ entry, mode: docCheck.complete ? 'verify' : 'reject' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filteredItems, focusedIndex, modalTarget]);

  if (phoneBlockedMsg) {
    return <OfficerPhoneBlockedNotice apiMessage={phoneBlockedMsg} />;
  }

  const handleConfirm = async (notes?: string) => {
    if (!modalTarget) return;
    setSubmitting(true);
    setModalError(null);
    const { entry, mode } = modalTarget;

    try {
      const result = await reviewVerification(entry.account.id, {
        status: mode === 'verify' ? 'VERIFIED' : 'REJECTED',
        notes,
      });
      setPendingItems((prev) => prev.filter((row) => row.account.id !== entry.account.id));
      setRejectedItems((prev) => prev.filter((row) => row.account.id !== entry.account.id));
      setModalTarget(null);
      dispatchNotificationsUpdated();
      router.refresh();

      if (mode === 'verify') {
        toast({ variant: 'success', title: tVerif('verifySuccess', { name: entry.account.name }) });
      } else if (entry.account.role === 'FARMER' && result.cancelledClaims > 0) {
        toast({
          variant: 'success',
          title: tVerif('rejectFarmerCancelledToast', {
            name: entry.account.name,
            count: result.cancelledClaims,
          }),
        });
      } else {
        toast({ variant: 'success', title: tVerif('rejectSuccess', { name: entry.account.name }) });
      }
    } catch (error) {
      if (isPhoneNotVerifiedError(error)) {
        setModalTarget(null);
        setPhoneBlockedMsg((error as ApiError).message);
        return;
      }
      const msg = error instanceof ApiError ? error.message : tVerif('reviewError');
      setModalError(msg);
      toast({ variant: 'danger', title: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={tVerif('statusTabsLabel')} className="flex flex-wrap gap-2">
        {(['pending', 'rejected'] as const).map((tab) => {
          const selected = statusTab === tab;
          const count = tab === 'pending' ? pendingItems.length : rejectedItems.length;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => { setStatusTab(tab); setFocusedIndex(-1); }}
              className={cn(
                'inline-flex min-h-[44px] items-center gap-2 rounded-md border px-4 text-sm font-semibold cursor-pointer',
                selected
                  ? 'border-primary bg-primary text-primary-contrast'
                  : 'border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text',
              )}
            >
              <span>{tVerif(`statusTabs.${tab}`)}</span>
              <span className="font-mono text-xs tabular-nums opacity-85">{count}</span>
            </button>
          );
        })}
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" aria-label={tVerif('roleFilterLabel')} className="flex flex-wrap gap-2">
            {(['all', 'FARMER', 'VENDOR'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={roleFilter === tab}
                onClick={() => setRoleFilter(tab)}
                className={cn(
                  'inline-flex min-h-[44px] items-center rounded-md border px-3.5 text-sm font-semibold cursor-pointer transition-colors',
                  roleFilter === tab
                    ? 'border-primary bg-primary text-primary-contrast'
                    : 'border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text',
                )}
              >
                {tVerif(`roleTabs.${tab}`)}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <label htmlFor="verifications-search" className="sr-only">{tVerif('searchLabel')}</label>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <Input
              ref={searchRef}
              id="verifications-search"
              type="search"
              className="pl-9"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={tVerif('searchPlaceholder')}
            />
          </div>
        </CardContent>
      </Card>

      <p className="hidden font-mono text-xs text-text-muted md:block">{tVerif('shortcutHint')}</p>

      {filteredItems.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="h-6 w-6" />}
          title={activeSource.length === 0 ? tVerif('emptyTitle') : tVerif('filteredEmptyTitle')}
          description={activeSource.length === 0 ? tVerif('emptyDescription') : tVerif('filteredEmptyDescription')}
        />
      ) : statusTab === 'pending' ? (
        <>
          <div className="space-y-4 md:hidden">
            {filteredItems.map((entry) => (
              <VerificationAccountCard
                key={entry.account.id}
                account={entry.account}
                documents={entry.documents}
                locale={locale}
                onApprove={() => { setModalError(null); setModalTarget({ entry, mode: 'verify' }); }}
                onReject={() => { setModalError(null); setModalTarget({ entry, mode: 'reject' }); }}
              />
            ))}
          </div>
          <VerificationsLedgerTable
            items={filteredItems}
            locale={locale}
            focusedIndex={focusedIndex}
            onApprove={(entry) => { setModalError(null); setModalTarget({ entry, mode: 'verify' }); }}
            onReject={(entry) => { setModalError(null); setModalTarget({ entry, mode: 'reject' }); }}
          />
        </>
      ) : (
        <RejectedVerificationsTable
          items={filteredItems}
          locale={locale}
          onApprove={(entry) => {
            setModalError(null);
            setModalTarget({ entry, mode: 'verify' });
          }}
        />
      )}

      {modalTarget ? (
        <VerificationReviewModal
          open
          mode={modalTarget.mode}
          accountName={modalTarget.entry.account.name}
          accountRole={modalTarget.entry.account.role}
          submitting={submitting}
          apiError={modalError}
          requireHoldOnVerify={statusTab === 'rejected'}
          onClose={() => setModalTarget(null)}
          onConfirm={handleConfirm}
        />
      ) : null}
    </div>
  );
}
