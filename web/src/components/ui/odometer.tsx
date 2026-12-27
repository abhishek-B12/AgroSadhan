'use client';

import { useEffect, useRef } from 'react';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import { cn } from '@/lib/cn';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';

const LATIN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

function digitIndexOf(char: string): number {
  const lat = LATIN_DIGITS.indexOf(char);
  if (lat !== -1) return lat;
  return DEVANAGARI_DIGITS.indexOf(char);
}

function readTrackOffsetEm(track: HTMLElement | undefined): number | null {
  if (!track) return null;
  const computed = getComputedStyle(track).transform;
  if (!computed || computed === 'none') return null;
  const m = new DOMMatrix(computed);
  const rowH = track.firstElementChild?.getBoundingClientRect().height ?? 0;
  if (!Number.isFinite(m.m42) || rowH <= 0) return null;
  return -m.m42 / (rowH * 1.2);
}

export interface OdometerProps {
  value: number;
  locale?: AppLocale;
  prefix?: string;
  suffix?: string;
  maximumFractionDigits?: number;
  className?: string;
}

export function Odometer({
  value,
  locale = 'en',
  prefix = '',
  suffix = '',
  maximumFractionDigits = 0,
  className,
}: OdometerProps) {
  const { isReduced } = useMotionPreference();
  const formatted = `${prefix}${formatLocaleNumber(value, locale, maximumFractionDigits)}${suffix}`;

  const textHostRef = useRef<HTMLSpanElement>(null);
  const stripLayerRef = useRef<HTMLSpanElement>(null);
  const prevFormattedRef = useRef<string>(formatted);
  const prevCharsRef = useRef<string[]>(Array.from(formatted));
  const animsRef = useRef<Animation[]>([]);
  const activeTracksRef = useRef<Map<number, HTMLElement>>(new Map());

  useEffect(() => {
    const prev = prevFormattedRef.current;
    const prevChars = prevCharsRef.current;
    const nextChars = Array.from(formatted);
    prevFormattedRef.current = formatted;
    prevCharsRef.current = nextChars;

    const textHost = textHostRef.current;
    const stripLayer = stripLayerRef.current;
    if (!textHost || !stripLayer) return;

    const liveOffsets = new Map<number, number>();
    for (const [slotFromRight, oldTrack] of activeTracksRef.current.entries()) {
      const em = readTrackOffsetEm(oldTrack);
      if (em !== null) liveOffsets.set(slotFromRight, em);
    }

    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];
    activeTracksRef.current.clear();
    stripLayer.replaceChildren();
    textHost.style.opacity = '1';

    if (prev === formatted || isReduced) return;

    const digits = locale === 'ne' ? DEVANAGARI_DIGITS : LATIN_DIGITS;
    const fragment = document.createDocumentFragment();
    const pendingAnims: Array<{ node: HTMLElement; fromRow: number; toRow: number }> = [];
    const offsetDiff = nextChars.length - prevChars.length;

    nextChars.forEach((char, idx) => {
      const toIdx = digitIndexOf(char);
      const slotFromRight = nextChars.length - 1 - idx;
      const prevIdxPos = idx - offsetDiff;
      const prevChar = prevIdxPos >= 0 ? prevChars[prevIdxPos] : undefined;
      const rawFromIdx = prevChar !== undefined ? digitIndexOf(prevChar) : -1;

      if (toIdx === -1) {
        const sym = document.createElement('span');
        sym.className = 'inline-block leading-[1.2]';
        sym.textContent = char;
        fragment.appendChild(sym);
        return;
      }

      const liveRow = liveOffsets.get(slotFromRight);
      const baseFrom = rawFromIdx === -1 ? 0 : rawFromIdx;
      const fromRow = liveRow !== undefined ? liveRow % 10 : baseFrom;
      const needsWrap = toIdx < fromRow;
      const toRow = needsWrap ? toIdx + 10 : toIdx;
      const stripDigits = needsWrap || fromRow >= 10 ? digits.concat(digits) : digits;

      const cell = document.createElement('span');
      cell.className =
        'relative inline-block h-[1.2em] overflow-hidden align-top leading-[1.2]';

      const track = document.createElement('span');
      track.className = 'flex flex-col leading-[1.2]';
      track.dataset.slotFromRight = String(slotFromRight);
      for (const d of stripDigits) {
        const row = document.createElement('span');
        row.className = 'block h-[1.2em] leading-[1.2]';
        row.textContent = d;
        track.appendChild(row);
      }

      cell.appendChild(track);
      fragment.appendChild(cell);
      if (Math.abs(fromRow - toRow) > 0.01 || rawFromIdx === -1) {
        activeTracksRef.current.set(slotFromRight, track);
        pendingAnims.push({ node: track, fromRow, toRow });
      } else {
        track.style.transform = `translate3d(0, ${-toRow * 1.2}em, 0)`;
      }
    });

    if (pendingAnims.length === 0) return;

    textHost.style.opacity = '0';
    stripLayer.appendChild(fragment);

    let remaining = pendingAnims.length;
    for (const { node, fromRow, toRow } of pendingAnims) {
      if (typeof node.animate !== 'function') {
        remaining -= 1;
        continue;
      }
      const anim = node.animate(
        [
          { transform: `translate3d(0, ${-fromRow * 1.2}em, 0)` },
          { transform: `translate3d(0, ${-toRow * 1.2}em, 0)` },
        ],
        {
          duration: 240,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );
      animsRef.current.push(anim);
      anim.onfinish = () => {
        remaining -= 1;
        if (remaining <= 0) {
          activeTracksRef.current.clear();
          stripLayer.replaceChildren();
          textHost.style.opacity = '1';
        }
      };
    }

    if (remaining === 0) {
      activeTracksRef.current.clear();
      stripLayer.replaceChildren();
      textHost.style.opacity = '1';
    }
  }, [formatted, isReduced, locale]);

  return (
    <span
      data-odometer="true"
      data-odometer-value={formatted}
      aria-label={formatted}
      className={cn(
        'tabular-nums relative inline-flex items-baseline font-bold tracking-tight leading-[1.2]',
        className,
      )}
    >
      <span ref={textHostRef} aria-hidden="true" className="inline-block leading-[1.2]">
        {formatted}
      </span>
      <span
        ref={stripLayerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 inline-flex items-baseline leading-[1.2]"
      />
    </span>
  );
}
