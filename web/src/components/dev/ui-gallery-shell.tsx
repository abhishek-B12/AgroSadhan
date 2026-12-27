'use client';

import { useTranslations } from 'next-intl';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import type { AppLocale } from '@/lib/formatters';
import { MotionSwitch } from '@/components/layout/motion-switch';
import { UiGalleryActions } from './ui-gallery-actions';
import { UiGalleryNavigation } from './ui-gallery-navigation';

export function UiGalleryShell({ locale }: { locale: AppLocale }) {
  const t = useTranslations('designKit.gallery');
  const tMotion = useTranslations('motion');
  const { resolvedMode } = useMotionPreference();

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-text sm:text-3xl">
            {t('title')}
          </h1>
          <p className="max-w-2xl text-sm text-text-muted">{t('subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            data-testid="resolved-motion-badge"
            className="rounded-sm border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-text"
          >
            {t('activeMotion', { mode: tMotion(resolvedMode) })}
          </span>
          <MotionSwitch alwaysShowLabels />
        </div>
      </header>

      <UiGalleryActions locale={locale} />
      <UiGalleryNavigation />
    </div>
  );
}
