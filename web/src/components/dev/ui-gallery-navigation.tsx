'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  FloatingField,
  focusFirstInvalidField,
} from '@/components/ui/floating-field';
import { LiquidNav } from '@/components/ui/liquid-nav';
import { LiquidTabs } from '@/components/ui/liquid-tabs';
import { OriginMenu } from '@/components/ui/origin-menu';
import { SearchExpand } from '@/components/ui/search-expand';
import { Sheet } from '@/components/ui/sheet';
import {
  ClaimRowSkeleton,
  KpiCardSkeleton,
  ProductCardSkeleton,
  SchemeCardSkeleton,
} from '@/components/ui/skeleton-presets';
import { SwipeRow } from '@/components/ui/swipe-row';
import { UndoToast, useUndoCollapse } from '@/components/ui/undo-toast';

export function UiGalleryNavigation() {
  const t = useTranslations('designKit.gallery');

  const [menuSelection, setMenuSelection] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetRerenders, setSheetRerenders] = useState(0);
  const [showSkeletons, setShowSkeletons] = useState(true);
  const [committedRows, setCommittedRows] = useState<string[]>([]);
  const [swipeMessage, setSwipeMessage] = useState('');
  const [fieldVal, setFieldVal] = useState('');
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);

  const { pendingEntries, scheduleCollapse, undo, isCollapsed } =
    useUndoCollapse(5000);

  const undoDemoRows = [
    { id: 'draft-1', label: t('undo.row1') },
    { id: 'draft-2', label: t('undo.row2') },
  ];

  const handleFloatingSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (fieldVal.trim().length < 3) {
      setFieldError(t('floatingField.error'));
      requestAnimationFrame(() => focusFirstInvalidField(e.currentTarget));
      return;
    }
    setFieldError(undefined);
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="dev-nav" className="space-y-4">
        <h2 id="dev-nav" className="text-xl font-bold text-text">
          {t('sections.navigation')}
        </h2>

        <LiquidTabs
          defaultTabId="seeds"
          ariaLabel={t('tabs.ariaLabel')}
          items={[
            { id: 'seeds', label: t('tabs.tab1'), content: <p className="text-sm">{t('tabs.panel1')}</p> },
            { id: 'machinery', label: t('tabs.tab2'), content: <p className="text-sm">{t('tabs.panel2')}</p> },
            { id: 'irrigation', label: t('tabs.tab3'), content: <p className="text-sm">{t('tabs.panel3')}</p> },
            { id: 'quotas', label: t('tabs.tab4'), content: <p className="text-sm">{t('tabs.panel4')}</p> },
            { id: 'deadlines', label: t('tabs.tab5'), content: <p className="text-sm">{t('tabs.panel5')}</p> },
          ]}
        />

        <LiquidNav
          ariaLabel={t('tabs.navLabel')}
          items={[
            { key: 'dev', href: '/dev/ui', label: t('tabs.tab1'), active: true },
            { key: 'mkt', href: '/marketplace', label: t('tabs.tab2'), active: false },
            { key: 'sub', href: '/subsidies', label: t('tabs.tab3'), active: false },
          ]}
        />

        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-5">
          <SearchExpand enableShortcut={false} />

          <OriginMenu
            triggerLabel={t('originMenu.trigger')}
            items={[
              {
                id: 'opt-1',
                label: t('originMenu.item1'),
                onSelect: () => setMenuSelection(t('originMenu.item1')),
              },
              {
                id: 'opt-2',
                label: t('originMenu.item2'),
                onSelect: () => setMenuSelection(t('originMenu.item2')),
              },
              {
                id: 'opt-3',
                label: t('originMenu.item3'),
                danger: true,
                onSelect: () => setMenuSelection(t('originMenu.item3')),
              },
            ]}
          />

          <Button variant="outline" onClick={() => setSheetOpen(true)}>
            {t('sheet.openButton')}
          </Button>

          {menuSelection ? (
            <span className="text-xs font-medium text-text-muted">
              {t('originMenu.selected', { value: menuSelection })}
            </span>
          ) : null}
        </div>

        <Sheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title={t('sheet.title')}
          description={t('sheet.description')}
        >
          <div className="space-y-4">
            <p className="text-sm text-text-muted">{t('sheet.body')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                data-testid="sheet-rerender-btn"
                onClick={() => setSheetRerenders((c) => c + 1)}
              >
                {t('sheet.rerenderButton')}
              </Button>
              <span
                data-testid="sheet-rerender-count"
                className="text-xs font-medium text-text-muted tabular-nums"
              >
                {t('sheet.rerenderCount', { count: sheetRerenders })}
              </span>
            </div>
            <Button onClick={() => setSheetOpen(false)}>
              {t('sheet.doneButton')}
            </Button>
          </div>
        </Sheet>
      </section>

      <section aria-labelledby="dev-rows" className="space-y-4">
        <h2 id="dev-rows" className="text-xl font-bold text-text">
          {t('sections.rowsAndForms')}
        </h2>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
            <h3 className="text-base font-bold text-text">{t('undo.title')}</h3>
            {undoDemoRows.map((row) => {
              const hidden =
                isCollapsed(row.id) || committedRows.includes(row.id);
              if (hidden) return null;
              return (
                <div
                  key={row.id}
                  data-undo-row-id={row.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface-2 px-3 py-2"
                >
                  <span className="text-sm font-medium text-text">
                    {row.label}
                  </span>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      scheduleCollapse(row.id, row.label, () =>
                        setCommittedRows((prev) => [...prev, row.id]),
                      )
                    }
                  >
                    {t('undo.deleteAction')}
                  </Button>
                </div>
              );
            })}

            <SwipeRow
              actionLabel={t('swipe.action')}
              onAction={() => setSwipeMessage(t('swipe.triggered'))}
            >
              <p className="text-sm font-medium text-text">{t('swipe.rowTitle')}</p>
              {swipeMessage ? (
                <p className="text-xs text-primary">{swipeMessage}</p>
              ) : null}
            </SwipeRow>
          </div>

          <form
            onSubmit={handleFloatingSubmit}
            className="space-y-4 rounded-lg border border-border bg-surface p-5"
            noValidate
          >
            <h3 className="text-base font-bold text-text">
              {t('floatingField.title')}
            </h3>
            <FloatingField
              label={t('floatingField.label')}
              hint={t('floatingField.hint')}
              value={fieldVal}
              onChange={(e) => setFieldVal(e.target.value)}
              error={fieldError}
            />
            <Button type="submit">{t('floatingField.submit')}</Button>
          </form>
        </div>

        <UndoToast entries={pendingEntries} onUndo={undo} />
      </section>

      <section aria-labelledby="dev-skeletons" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="dev-skeletons" className="text-xl font-bold text-text">
            {t('sections.skeletonsAndBento')}
          </h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowSkeletons((prev) => !prev)}
          >
            {showSkeletons ? t('skeletons.showLoaded') : t('skeletons.showSkeletons')}
          </Button>
        </div>

        <div data-testid="skeleton-swap-zone" className="space-y-4">
          {showSkeletons ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <ProductCardSkeleton />
              <SchemeCardSkeleton />
              <div className="min-w-0 space-y-3">
                <KpiCardSkeleton />
                <ClaimRowSkeleton />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex h-[340px] flex-col justify-between rounded-lg border border-border bg-surface p-4 shadow-sm">
                <p className="font-semibold text-text">{t('skeletons.loadedProduct')}</p>
                <p className="text-sm text-text-muted">{t('skeletons.loadedNote')}</p>
              </div>
              <div className="flex h-[248px] flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-sm">
                <p className="font-semibold text-text">{t('skeletons.loadedScheme')}</p>
                <p className="text-sm text-text-muted">{t('skeletons.loadedNote')}</p>
              </div>
              <div className="min-w-0 space-y-3">
                <div className="flex h-[156px] flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-sm">
                  <p className="font-semibold text-text">{t('skeletons.loadedKpi')}</p>
                </div>
                <div className="flex h-[88px] items-center justify-between rounded-lg border border-border bg-surface px-5">
                  <p className="font-semibold text-text">{t('skeletons.loadedClaim')}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-[6px] border border-border bg-surface p-4">
            <h3 className="text-base font-bold text-text">{t('bento.spotTitle')}</h3>
            <p className="mt-1 text-sm text-text-muted">{t('bento.spotDesc')}</p>
          </div>
          <div className="rounded-[6px] border border-border bg-surface p-4">
            <h3 className="text-base font-bold text-text">{t('bento.expandTitle')}</h3>
            <p className="mt-1 text-sm text-text-muted">{t('bento.expandSummary')}</p>
          </div>
        </div>

        <div className="rounded-[6px] border border-border bg-surface-2 p-5 text-sm text-text">
          {t('reveal.copy')}
        </div>
      </section>
    </div>
  );
}
