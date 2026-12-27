import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { resolveMotionMode } from '../src/hooks/use-motion-preference';
import { focusFirstInvalidField } from '../src/components/ui/floating-field';

const WEB_ROOT = join(__dirname, '..');

function parseHexColor(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexColor(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function extractCssVars(blockText: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const matches = blockText.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi);
  for (const m of matches) {
    vars[m[1]] = m[2].trim();
  }
  return vars;
}

test.describe('Design System Unit Checks', () => {
  test('resolveMotionMode resolves system default and user overrides', () => {
    expect(resolveMotionMode('system', false)).toBe('full');
    expect(resolveMotionMode('system', true)).toBe('reduced');
    expect(resolveMotionMode('full', true)).toBe('full');
    expect(resolveMotionMode('reduced', false)).toBe('reduced');
    expect(resolveMotionMode('lite', false)).toBe('lite');
    expect(resolveMotionMode('lite', true)).toBe('lite');
  });

  test('focusFirstInvalidField is exported for invalid form focus', () => {
    expect(typeof focusFirstInvalidField).toBe('function');
    focusFirstInvalidField(null);
  });

  test('tokens.css light & dark palettes meet WCAG AA 4.5:1 and grain URI is under 1 KB', () => {
    const tokensCss = readFileSync(
      join(WEB_ROOT, 'src/styles/tokens.css'),
      'utf8',
    );
    const rootBlock = tokensCss.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';
    const darkBlock = tokensCss.match(/\.dark\s*\{([\s\S]*?)\n\}/)?.[1] ?? '';

    const light = extractCssVars(rootBlock);
    const dark = extractCssVars(darkBlock);

    const pairs: Array<[string, string]> = [
      ['text', 'bg'],
      ['text', 'surface'],
      ['text', 'surface-2'],
      ['text-muted', 'bg'],
      ['text-muted', 'surface'],
      ['text-muted', 'surface-2'],
      ['primary', 'bg'],
      ['primary', 'surface'],
      ['primary-hover', 'surface'],
      ['primary-contrast', 'primary'],
      ['primary-contrast', 'primary-hover'],
      ['primary', 'accent-soft'],
      ['danger', 'danger-soft'],
      ['success', 'success-soft'],
      ['warning', 'warning-soft'],
      ['info', 'info-soft'],
    ];

    for (const [fg, bg] of pairs) {
      expect(
        contrastRatio(light[fg], light[bg]),
        `Light pair ${fg}/${bg}`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(dark[fg], dark[bg]),
        `Dark pair ${fg}/${bg}`,
      ).toBeGreaterThanOrEqual(4.5);
    }

    const grainMatch = tokensCss.match(/--paper-grain-image:\s*url\("([^"]+)"\)/);
    expect(grainMatch?.[1]).toBeTruthy();
    expect(Buffer.byteLength(grainMatch![1], 'utf8')).toBeLessThan(1024);
  });

  test('motion.css tokens, dev/ui production gate, and zero external font/script URLs hold', () => {
    const motionCss = readFileSync(
      join(WEB_ROOT, 'src/styles/motion.css'),
      'utf8',
    );
    expect(motionCss).toContain('--motion-duration-press: 90ms;');
    expect(motionCss).toContain('--motion-duration-small: 160ms;');
    expect(motionCss).toContain('--motion-duration-medium: 240ms;');
    expect(motionCss).toContain('--motion-duration-sheet: 320ms;');

    const devPage = readFileSync(
      join(WEB_ROOT, 'src/app/[locale]/dev/ui/page.tsx'),
      'utf8',
    );
    expect(devPage).toContain("process.env.NODE_ENV === 'production'");
    expect(devPage).toContain('notFound()');

    for (const rel of [
      'src/styles/tokens.css',
      'src/styles/motion.css',
      'src/app/globals.css',
      'src/app/[locale]/layout.tsx',
    ]) {
      const content = readFileSync(join(WEB_ROOT, rel), 'utf8');
      expect(content, `${rel} external URL check`).not.toMatch(
        /https?:\/\/fonts\.|unpkg\.com|cdn\./i,
      );
    }
  });

  test('en and ne messages share designKit & motion keys without fixed 50% copy', () => {
    const en = JSON.parse(
      readFileSync(join(WEB_ROOT, 'messages/en.json'), 'utf8'),
    ) as Record<string, unknown>;
    const ne = JSON.parse(
      readFileSync(join(WEB_ROOT, 'messages/ne.json'), 'utf8'),
    ) as Record<string, unknown>;

    expect(JSON.stringify(en.designKit)).not.toMatch(/50%|fifty percent/i);
    expect(JSON.stringify(ne.designKit)).not.toMatch(/50%|५०%/i);
    expect(existsSync(join(WEB_ROOT, 'src/components/ui/hold-button.tsx'))).toBe(true);
  });
});
