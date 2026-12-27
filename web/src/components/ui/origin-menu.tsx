'use client';

import { ChevronDown } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface OriginMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  danger?: boolean;
}

export interface OriginMenuProps {
  triggerLabel: string;
  triggerPrefix?: ReactNode;
  triggerClassName?: string;
  items: OriginMenuItem[];
  align?: 'start' | 'end';
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function OriginMenu({
  triggerLabel,
  triggerPrefix,
  triggerClassName,
  items,
  align = 'end',
  onOpenChange,
  className,
}: OriginMenuProps) {
  const { isReduced } = useMotionPreference();
  const [open, setOpen] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const closeAndFocusTrigger = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useEffect(() => {
    onOpenChange?.(open);
  }, [onOpenChange, open]);

  useEffect(() => {
    if (!open) return;

    const onOutsideClick = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutsideClick);
    requestAnimationFrame(() => itemRefs.current[0]?.focus());

    const menuEl = menuRef.current;
    if (menuEl && typeof menuEl.animate === 'function') {
      menuEl.animate(
        isReduced
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { opacity: 0, transform: 'scale(0.92)' },
              { opacity: 1, transform: 'scale(1)' },
            ],
        {
          duration: 160,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        },
      );
    }

    return () => window.removeEventListener('pointerdown', onOutsideClick);
  }, [open, isReduced]);

  const handleMenuKeyDown = (
    e: KeyboardEvent<HTMLElement>,
    idx: number,
  ) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeAndFocusTrigger();
      return;
    }
    if (items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      itemRefs.current[(idx + 1) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      itemRefs.current[(idx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      itemRefs.current[items.length - 1]?.focus();
    }
  };

  return (
    <div ref={rootRef} className={cn('relative inline-block', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm font-medium text-text hover:bg-surface-2 cursor-pointer',
          triggerClassName,
        )}
      >
        {triggerPrefix}
        <span className="truncate">{triggerLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'h-4 w-4 text-text-muted',
            !isReduced ? 'transition-transform duration-[var(--motion-duration-small)]' : '',
            open && !isReduced ? 'rotate-180' : '',
          )}
        />
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          style={{
            transformOrigin: align === 'end' ? 'top right' : 'top left',
          }}
          className={cn(
            'absolute top-full z-40 mt-1.5 min-w-[200px] rounded-md border border-border bg-surface p-1 shadow-md',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((item, idx) => (
            <button
              key={item.id}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              onKeyDown={(e) => handleMenuKeyDown(e, idx)}
              className={cn(
                'flex min-h-[44px] w-full items-center rounded-sm px-3 text-left text-sm font-medium hover:bg-surface-2 cursor-pointer',
                item.danger ? 'text-danger' : 'text-text',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
