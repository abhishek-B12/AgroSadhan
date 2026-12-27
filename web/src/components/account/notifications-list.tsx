'use client';

import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import {
  dispatchNotificationsUpdated,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/lib/farmer-client';
import { formatDate, type AppLocale } from '@/lib/formatters';
import { formatNotificationText, getNotificationHref } from '@/lib/notifications';
import type { InAppNotification, NotificationsPagination } from '@/lib/types/farmer';
import type { UserRole } from '@/lib/types/session';
import {
  Badge,
  Button,
  EmptyState,
  SwipeRow,
  UndoToast,
  useToast,
  useUndoCollapse,
} from '@/components/ui';
import { UrlPagination } from '@/components/catalog/url-pagination';

export interface NotificationsListProps {
  initialItems: InAppNotification[];
  pagination: NotificationsPagination;
  locale: AppLocale;
  viewerRole: UserRole;
}

export function NotificationsList({
  initialItems,
  pagination,
  locale,
  viewerRole,
}: NotificationsListProps) {
  const tNotif = useTranslations('notifications');
  const tTemplates = useTranslations('notifications.templates');
  const { toast } = useToast();
  const router = useRouter();
  const { pendingEntries, scheduleCollapse, undo, isCollapsed } =
    useUndoCollapse(5000);

  const [prevInitial, setPrevInitial] = useState(initialItems);
  const [items, setItems] = useState<InAppNotification[]>(initialItems);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  if (initialItems !== prevInitial) {
    setPrevInitial(initialItems);
    setItems(initialItems);
  }

  const hasUnread = items.some((item) => item.readAt === null);

  const setItemReadAt = (id: number, readAt: string | null) => {
    setItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, readAt } : row)),
    );
  };

  const notifyError = (error: unknown) =>
    toast({
      variant: 'danger',
      title: error instanceof ApiError ? error.message : tNotif('actionError'),
    });

  const handleMarkRead = async (item: InAppNotification) => {
    if (item.readAt !== null) return;
    setBusyId(item.id);
    setItemReadAt(item.id, new Date().toISOString());
    dispatchNotificationsUpdated({ delta: -1 });
    try {
      const updated = await markNotificationRead(item.id);
      setItemReadAt(item.id, updated.readAt ?? new Date().toISOString());
      dispatchNotificationsUpdated();
      router.refresh();
    } catch (error) {
      setItemReadAt(item.id, null);
      dispatchNotificationsUpdated({ delta: 1 });
      notifyError(error);
    } finally {
      setBusyId(null);
    }
  };

  const handleSwipeMarkRead = (item: InAppNotification) => {
    const undoKey = String(item.id);
    if (item.readAt !== null || isCollapsed(undoKey)) return;

    setItemReadAt(item.id, new Date().toISOString());
    dispatchNotificationsUpdated({ delta: -1 });

    scheduleCollapse(undoKey, tNotif('markedReadUndo'), async () => {
      try {
        const updated = await markNotificationRead(item.id);
        setItemReadAt(item.id, updated.readAt ?? new Date().toISOString());
        dispatchNotificationsUpdated();
        router.refresh();
      } catch (error) {
        setItemReadAt(item.id, null);
        dispatchNotificationsUpdated({ delta: 1 });
        notifyError(error);
      }
    });
  };

  const handleUndoMarkRead = (undoKey: string) => {
    const id = Number(undoKey);
    undo(undoKey);
    if (Number.isInteger(id)) {
      setItemReadAt(id, null);
      dispatchNotificationsUpdated({ delta: 1 });
    }
  };

  const handleOpenLink = async (item: InAppNotification, href: string) => {
    if (item.readAt === null) {
      setBusyId(item.id);
      setItemReadAt(item.id, new Date().toISOString());
      dispatchNotificationsUpdated({ delta: -1 });
      try {
        const updated = await markNotificationRead(item.id);
        setItemReadAt(item.id, updated.readAt ?? new Date().toISOString());
        dispatchNotificationsUpdated();
      } catch {
        // Proceed with navigation even if markRead hits a transient failure
      } finally {
        setBusyId(null);
      }
    }
    router.push(href);
    router.refresh();
  };

  const handleMarkAllRead = async () => {
    const snapshot = items;
    for (const entry of pendingEntries) {
      undo(entry.id);
    }
    setMarkingAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) =>
      prev.map((row) => ({ ...row, readAt: row.readAt ?? nowIso })),
    );
    dispatchNotificationsUpdated(0);
    try {
      await markAllNotificationsRead();
      toast({ variant: 'success', title: tNotif('allMarkedRead') });
      router.refresh();
    } catch (error) {
      setItems(snapshot);
      dispatchNotificationsUpdated();
      notifyError(error);
    } finally {
      setMarkingAll(false);
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Bell className="h-6 w-6" />}
        title={tNotif('emptyTitle')}
        description={
          viewerRole === 'OFFICER'
            ? tNotif('officerEmptyHint')
            : tNotif('emptyDescription')
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={!hasUnread || markingAll}
          morphStatus={markingAll ? 'loading' : 'idle'}
          onClick={handleMarkAllRead}
          leftIcon={<CheckCheck className="h-4 w-4" aria-hidden="true" />}
        >
          {tNotif('markAllRead')}
        </Button>
      </div>

      <ul className="space-y-3">
        {items.map((item) => {
          if (isCollapsed(String(item.id))) {
            return null;
          }
          const isUnread = item.readAt === null;
          const message = formatNotificationText(
            item.templateKey,
            item.params,
            locale,
            (key, values) => tTemplates(key, values),
          );
          const href = getNotificationHref(item.templateKey, viewerRole, item.params);

          return (
            <li key={item.id} data-notification-id={item.id}>
              <SwipeRow
                actionLabel={tNotif('markRead')}
                actionVariant="primary"
                disabled={!isUnread}
                showInlineTrigger={false}
                onAction={() => handleSwipeMarkRead(item)}
                className={isUnread ? 'border-primary/45 bg-surface-2' : 'border-border bg-surface'}
                contentClassName={cn('flex-col items-stretch gap-3 p-4 sm:flex-row sm:items-center sm:justify-between', isUnread ? 'bg-surface-2' : 'bg-surface')}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {isUnread ? (
                        <Badge variant="info">{tNotif('unreadBadge')}</Badge>
                      ) : (
                        <Badge variant="neutral">{tNotif('readBadge')}</Badge>
                      )}
                      <span className="text-xs text-text-muted">
                        {formatDate(item.createdAt, locale)}
                      </span>
                    </div>
                    <p
                      className={cn(
                        'text-sm leading-relaxed text-text',
                        isUnread ? 'font-semibold' : 'font-normal',
                      )}
                    >
                      {message}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {href ? (
                      <a
                        href={`/${locale}${href}`}
                        onClick={(event) => {
                          event.preventDefault();
                          void handleOpenLink(item, href);
                        }}
                        className="inline-flex min-h-[48px] items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-primary hover:border-primary"
                      >
                        <span>{tNotif('openLink')}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                    ) : null}

                    {isUnread ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="lg"
                        loading={busyId === item.id}
                        disabled={busyId === item.id}
                        onClick={() => handleMarkRead(item)}
                        leftIcon={<Check className="h-4 w-4" aria-hidden="true" />}
                      >
                        {tNotif('markRead')}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </SwipeRow>
            </li>
          );
        })}
      </ul>

      <UrlPagination
        page={pagination.page}
        totalPages={pagination.totalPages}
      />

      <UndoToast
        entries={pendingEntries}
        onUndo={handleUndoMarkRead}
        className="[&_button]:min-h-[48px]"
      />
    </div>
  );
}
