'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';

export interface SmartHeaderProps {
  keepVisible?: boolean;
  className?: string;
  children: ReactNode;
}

export function SmartHeader({
  keepVisible = false,
  className,
  children,
}: SmartHeaderProps) {
  const { resolvedMode, isReduced } = useMotionPreference();
  const headerRef = useRef<HTMLElement>(null);
  const lastScrollYRef = useRef(0);

  const [scrolledHidden, setScrolledHidden] = useState(false);
  const [focusInside, setFocusInside] = useState(false);

  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastScrollYRef.current;
      lastScrollYRef.current = y;

      if (y <= 48 || dy < -4) {
        setScrolledHidden(false);
      } else if (dy > 6 && y > 72) {
        setScrolledHidden(true);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isHidden =
    resolvedMode !== 'lite' &&
    scrolledHidden &&
    !keepVisible &&
    !focusInside;

  return (
    <header
      ref={headerRef}
      data-print-hide
      data-smart-hidden={isHidden ? 'true' : 'false'}
      onFocusCapture={() => setFocusInside(true)}
      onBlurCapture={(e) => {
        const next = e.relatedTarget as Node | null;
        if (!next || !headerRef.current?.contains(next)) {
          setFocusInside(false);
        }
      }}
      style={
        isHidden
          ? isReduced
            ? { opacity: 0, pointerEvents: 'none' }
            : { transform: 'translate3d(0, -100%, 0)' }
          : isReduced
            ? { opacity: 1 }
            : { transform: 'translate3d(0, 0, 0)' }
      }
      className={cn(
        'sticky top-0 z-40 border-b border-border bg-surface print:hidden',
        isReduced
          ? 'transition-opacity duration-[var(--motion-duration-small)]'
          : 'transition-transform duration-[var(--motion-duration-medium)] ease-[var(--motion-ease-out)]',
        className,
      )}
    >
      {children}
    </header>
  );
}
