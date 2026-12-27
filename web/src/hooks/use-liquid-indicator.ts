'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface LiquidIndicatorOptions {
  activeKey: string;
  keyCount: number;
  isReduced: boolean;
  scrollRef: RefObject<HTMLElement | null>;
  indicatorRef: RefObject<HTMLDivElement | null>;
  itemRefs: RefObject<Record<string, HTMLElement | null>>;
}

interface IndicatorStateRefs {
  animRef: RefObject<Animation | null>;
  posRef: RefObject<{ x: number; w: number }>;
  baseWRef: RefObject<number>;
  hasInitRef: RefObject<boolean>;
}

function positionLiquidIndicator(
  container: HTMLElement | null,
  indicator: HTMLDivElement | null,
  item: HTMLElement | null | undefined,
  animate: boolean,
  isReduced: boolean,
  { animRef, posRef, baseWRef, hasInitRef }: IndicatorStateRefs,
): void {
  if (!container || !indicator || !item) return;

  const nextX = item.offsetLeft;
  const nextW = item.offsetWidth;
  if (nextW <= 0) return;

  if (isReduced) {
    animRef.current?.cancel();
    indicator.style.transform = '';
    indicator.style.left = `${nextX}px`;
    indicator.style.width = `${nextW}px`;
    indicator.style.opacity = '1';
    posRef.current = { x: nextX, w: nextW };
    return;
  }

  indicator.style.left = '0px';
  indicator.style.opacity = '1';
  let startX = posRef.current.x;
  let startW = posRef.current.w;

  const prevSetW = Number.parseFloat(indicator.style.width || '0');
  const computed = getComputedStyle(indicator).transform;
  if (computed && computed !== 'none' && prevSetW > 0) {
    const m = new DOMMatrix(computed);
    if (Number.isFinite(m.m41) && m.a > 0) {
      startX = m.m41;
      startW = m.a * prevSetW;
    }
  }

  animRef.current?.cancel();
  if (!hasInitRef.current || baseWRef.current <= 0) {
    baseWRef.current = nextW;
    indicator.style.width = `${nextW}px`;
  }
  const baseW = baseWRef.current || nextW;
  const targetScale = nextW / baseW;

  if (!animate || !hasInitRef.current || typeof indicator.animate !== 'function') {
    hasInitRef.current = true;
    posRef.current = { x: nextX, w: nextW };
    indicator.style.transform = `translate3d(${nextX}px, 0, 0) scaleX(${targetScale})`;
    return;
  }

  const startRatio = Math.max(0.2, Math.min(4, (startW || nextW) / baseW));
  posRef.current = { x: nextX, w: nextW };

  const anim = indicator.animate(
    [
      { transform: `translate3d(${startX}px, 0, 0) scaleX(${startRatio})` },
      { transform: `translate3d(${nextX}px, 0, 0) scaleX(${targetScale})` },
    ],
    {
      duration: 240,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    },
  );
  animRef.current = anim;
  anim.onfinish = () => {
    if (posRef.current.x === nextX && posRef.current.w === nextW) {
      indicator.style.transform = `translate3d(${nextX}px, 0, 0) scaleX(${targetScale})`;
    }
    anim.cancel();
  };
}

export function useLiquidIndicator({
  activeKey,
  keyCount,
  isReduced,
  scrollRef,
  indicatorRef,
  itemRefs,
}: LiquidIndicatorOptions) {
  const animRef = useRef<Animation | null>(null);
  const posRef = useRef<{ x: number; w: number }>({ x: 0, w: 0 });
  const baseWRef = useRef(0);
  const hasInitRef = useRef(false);
  const rubberAnimRef = useRef<Animation | null>(null);
  const dragRef = useRef<{ startX: number; scrollLeft: number; dragged: boolean } | null>(
    null,
  );

  useIsomorphicLayoutEffect(() => {
    positionLiquidIndicator(
      scrollRef.current,
      indicatorRef.current,
      itemRefs.current[activeKey],
      true,
      isReduced,
      { animRef, posRef, baseWRef, hasInitRef },
    );
    const activeEl = itemRefs.current[activeKey];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({
        behavior: isReduced ? 'auto' : 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
    }
  }, [activeKey, indicatorRef, isReduced, itemRefs, scrollRef]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() =>
      positionLiquidIndicator(
        scrollRef.current,
        indicatorRef.current,
        itemRefs.current[activeKey],
        false,
        isReduced,
        { animRef, posRef, baseWRef, hasInitRef },
      ),
    );
    ro.observe(container);
    for (const el of Object.values(itemRefs.current)) {
      if (el) ro.observe(el);
    }
    return () => ro.disconnect();
  }, [activeKey, keyCount, indicatorRef, isReduced, itemRefs, scrollRef]);

  const snapRubberBack = useCallback(
    (strip: HTMLElement, fromOffset: number) => {
      if (isReduced || fromOffset === 0 || typeof strip.animate !== 'function') {
        strip.style.transform = '';
        return;
      }
      rubberAnimRef.current?.cancel();
      const anim = strip.animate(
        [
          { transform: `translate3d(${fromOffset}px, 0, 0)` },
          { transform: 'translate3d(0, 0, 0)' },
        ],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
      rubberAnimRef.current = anim;
      strip.style.transform = '';
    },
    [isReduced],
  );

  const onStripPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const container = scrollRef.current;
      if (!container || e.pointerType === 'mouse') return;
      dragRef.current = {
        startX: e.clientX,
        scrollLeft: container.scrollLeft,
        dragged: false,
      };
    },
    [scrollRef],
  );

  const onStripPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const container = scrollRef.current;
      const state = dragRef.current;
      if (!container || !state) return;
      const dx = e.clientX - state.startX;
      if (Math.abs(dx) > 4) state.dragged = true;

      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      const rawScroll = state.scrollLeft - dx;
      container.scrollLeft = Math.max(0, Math.min(maxScroll, rawScroll));

      if (!isReduced) {
        const overscroll =
          rawScroll < 0 ? -rawScroll : rawScroll > maxScroll ? maxScroll - rawScroll : 0;
        if (overscroll !== 0) {
          const damped = Math.sign(overscroll) * Math.min(28, Math.pow(Math.abs(overscroll), 0.7) * 1.4);
          container.style.transform = `translate3d(${damped}px, 0, 0)`;
        } else {
          container.style.transform = '';
        }
      }
    },
    [isReduced, scrollRef],
  );

  const onStripPointerUp = useCallback(() => {
    const container = scrollRef.current;
    dragRef.current = null;
    if (!container) return;
    const match = container.style.transform.match(/translate3d\(([-\d.]+)px/);
    const offset = match ? Number.parseFloat(match[1]) : 0;
    snapRubberBack(container, offset);
  }, [scrollRef, snapRubberBack]);

  return {
    stripHandlers: {
      onPointerDown: onStripPointerDown,
      onPointerMove: onStripPointerMove,
      onPointerUp: onStripPointerUp,
      onPointerCancel: onStripPointerUp,
    },
  };
}
