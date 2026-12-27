'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  defaultTabId?: string;
  ariaLabel?: string;
  className?: string;
}

export function Tabs({ items, defaultTabId, ariaLabel, className }: TabsProps) {
  const tCommon = useTranslations('common');
  const baseId = useId();
  const resolvedAriaLabel = ariaLabel ?? tCommon('tabsLabel');
  const [activeId, setActiveId] = useState<string>(
    defaultTabId && items.some((item) => item.id === defaultTabId)
      ? defaultTabId
      : (items[0]?.id ?? ''),
  );
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (items.length === 0) {
    return null;
  }

  const handleKeyDown = (index: number, key: string) => {
    let nextIndex = index;
    if (key === 'ArrowRight') {
      nextIndex = (index + 1) % items.length;
    } else if (key === 'ArrowLeft') {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (key === 'Home') {
      nextIndex = 0;
    } else if (key === 'End') {
      nextIndex = items.length - 1;
    } else {
      return;
    }

    const nextItem = items[nextIndex];
    if (nextItem) {
      setActiveId(nextItem.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div
        role="tablist"
        aria-label={resolvedAriaLabel}
        className="flex flex-wrap gap-1 rounded-md border border-border bg-surface-2 p-1"
      >
        {items.map((item, index) => {
          const isSelected = item.id === activeId;
          const tabId = `${baseId}-tab-${item.id}`;
          const panelId = `${baseId}-panel-${item.id}`;

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveId(item.id)}
              onKeyDown={(event) => handleKeyDown(index, event.key)}
              className={cn(
                'inline-flex min-h-[44px] items-center justify-center rounded-sm px-4 py-2 text-sm font-semibold transition-colors cursor-pointer',
                isSelected
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-text-muted hover:text-text',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {items.map((item) => {
        const isSelected = item.id === activeId;
        const tabId = `${baseId}-tab-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;

        return (
          <div
            key={item.id}
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId}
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
