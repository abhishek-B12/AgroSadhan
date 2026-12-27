'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type ReactNode } from 'react';
import { useLiquidIndicator } from '@/hooks/use-liquid-indicator';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface LiquidTabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface LiquidTabsProps {
  items: LiquidTabItem[];
  defaultTabId?: string;
  activeTabId?: string;
  onTabChange?: (tabId: string) => void;
  ariaLabel?: string;
  className?: string;
}

export function LiquidTabs({
  items,
  defaultTabId,
  activeTabId,
  onTabChange,
  ariaLabel,
  className,
}: LiquidTabsProps) {
  const tCommon = useTranslations('common');
  const { isReduced, isLite } = useMotionPreference();
  const baseId = useId();
  const resolvedAriaLabel = ariaLabel ?? tCommon('tabsLabel');

  const [internalId, setInternalId] = useState<string>(
    defaultTabId && items.some((i) => i.id === defaultTabId)
      ? defaultTabId
      : (items[0]?.id ?? ''),
  );
  const currentId = activeTabId ?? internalId;

  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const { stripHandlers } = useLiquidIndicator({
    activeKey: currentId,
    keyCount: items.length,
    isReduced,
    scrollRef: listRef,
    indicatorRef,
    itemRefs: tabRefs,
  });

  if (items.length === 0) {
    return null;
  }

  const selectTab = (nextId: string) => {
    if (activeTabId === undefined) {
      setInternalId(nextId);
    }
    onTabChange?.(nextId);
  };

  const handleKeyDown = (index: number, key: string) => {
    let nextIndex = index;
    if (key === 'ArrowRight') nextIndex = (index + 1) % items.length;
    else if (key === 'ArrowLeft')
      nextIndex = (index - 1 + items.length) % items.length;
    else if (key === 'Home') nextIndex = 0;
    else if (key === 'End') nextIndex = items.length - 1;
    else return;

    const target = items[nextIndex];
    if (target) {
      selectTab(target.id);
      tabRefs.current[target.id]?.focus();
    }
  };

  return (
    <div
      className={cn('flex min-w-0 flex-col gap-3', className)}
      data-active-tab={currentId}
    >
      <div
        ref={listRef}
        {...stripHandlers}
        role="tablist"
        aria-label={resolvedAriaLabel}
        data-testid="liquid-tabs-strip"
        className="no-scrollbar relative flex flex-nowrap gap-1 overflow-x-auto rounded-md border border-border bg-surface-2 p-1"
      >
        <div
          ref={indicatorRef}
          data-testid="liquid-tabs-indicator"
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute bottom-1 top-1 origin-left rounded-sm bg-surface shadow-sm"
        />

        {items.map((item, idx) => {
          const isSelected = item.id === currentId;
          const tabId = `${baseId}-tab-${item.id}`;
          const panelId = `${baseId}-panel-${item.id}`;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => selectTab(item.id)}
              onKeyDown={(e) => handleKeyDown(idx, e.key)}
              className={cn(
                'relative z-10 inline-flex min-h-[44px] shrink-0 items-center justify-center whitespace-nowrap rounded-sm px-4 py-2 text-sm font-semibold cursor-pointer',
                isLite
                  ? ''
                  : 'transition-colors duration-[var(--motion-duration-small)]',
                isSelected ? 'text-primary' : 'text-text-muted hover:text-text',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {items.map((item) => {
        const isSelected = item.id === currentId;
        return (
          <div
            key={item.id}
            id={`${baseId}-panel-${item.id}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${item.id}`}
            hidden={!isSelected}
            className="rounded-md border border-border bg-surface p-4 text-text"
          >
            {isSelected ? item.content : null}
          </div>
        );
      })}
    </div>
  );
}
