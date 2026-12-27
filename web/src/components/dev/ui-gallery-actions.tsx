'use client';

import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import type { AppLocale } from '@/lib/formatters';
import {
  Button,
  type ButtonMorphStatus,
} from '@/components/ui/button';
import { CopyButton } from '@/components/ui/copy-button';
import { HoldButton, type HoldButtonHandle } from '@/components/ui/hold-button';
import {
  LedgerTable,
  PaperGrainSurface,
  TerraceContourPattern,
  VoucherTicket,
} from '@/components/ui/identity-assets';
import { Badge } from '@/components/ui/badge';
import { Odometer } from '@/components/ui/odometer';
import { Toggle } from '@/components/ui/toggle';

export function UiGalleryActions({ locale }: { locale: AppLocale }) {
  const t = useTranslations('designKit.gallery');
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');
  const [holdCount, setHoldCount] = useState(0);
  const [autoRenew, setAutoRenew] = useState(false);
  const [quotaUnits, setQuotaUnits] = useState(1250);
  const [rollUnits, setRollUnits] = useState(9);
  const [holdResetKey, setHoldResetKey] = useState(0);
  const holdRef = useRef<HoldButtonHandle>(null);

  return (
    <div className="space-y-8">
      <section aria-labelledby="dev-identity" className="space-y-4">
        <h2 id="dev-identity" className="text-xl font-bold text-text">
          {t('sections.identity')}
        </h2>

        <PaperGrainSurface className="relative overflow-hidden p-6">
          <TerraceContourPattern className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full" />
          <div className="relative z-10 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {t('identity.paperEyebrow')}
            </p>
            <h3 className="font-display text-2xl font-bold text-text">
              {t('identity.displayHeading')}
            </h3>
            <p className="max-w-2xl text-sm text-text-muted">
              {t('identity.bodyCopy')}
            </p>
          </div>
        </PaperGrainSurface>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <VoucherTicket
            header={
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-text-muted">
                    {t('identity.voucherLabel')}
                  </p>
                  <p className="font-display text-lg font-bold text-text">
                    AG-SUB-2026-00104
                  </p>
                </div>
                <Badge variant="success">{t('badges.active')}</Badge>
              </div>
            }
            stub={
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-text-muted">{t('identity.voucherStubNote')}</span>
                <CopyButton value="AG-SUB-2026-00104" label={t('buttons.copyCode')} />
              </div>
            }
          />

          <LedgerTable caption={t('identity.ledgerCaption')}>
            <thead>
              <tr>
                <th>{t('identity.colScheme')}</th>
                <th>{t('identity.colMunicipality')}</th>
                <th className="text-right">{t('identity.colQuota')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t('identity.row1Title')}</td>
                <td>{t('identity.row1Place')}</td>
                <td className="text-right tabular-nums">
                  <Odometer value={42} locale={locale} /> /{' '}
                  <Odometer value={50} locale={locale} />
                </td>
              </tr>
              <tr>
                <td>{t('identity.row2Title')}</td>
                <td>{t('identity.row2Place')}</td>
                <td className="text-right tabular-nums">
                  <Odometer value={18} locale={locale} /> /{' '}
                  <Odometer value={30} locale={locale} />
                </td>
              </tr>
            </tbody>
          </LedgerTable>
        </div>
      </section>

      <section aria-labelledby="dev-buttons" className="space-y-4">
        <h2 id="dev-buttons" className="text-xl font-bold text-text">
          {t('sections.controls')}
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <PaperGrainSurface className="space-y-4 p-5">
            <h3 className="text-base font-bold text-text">{t('buttons.morphTitle')}</h3>
            <div className="flex flex-wrap gap-2">
              {(['idle', 'loading', 'success', 'error'] as const).map((st) => (
                <Button
                  key={st}
                  variant={morphStatus === st ? 'primary' : 'outline'}
                  size="sm"
                  morphStatus={morphStatus === st ? st : 'idle'}
                  onClick={() => setMorphStatus(st)}
                >
                  {t(`buttons.states.${st}`)}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="primary">{t('buttons.primary')}</Button>
              <Button variant="secondary">{t('buttons.secondary')}</Button>
              <Button variant="danger">{t('buttons.danger')}</Button>
            </div>
          </PaperGrainSurface>

          <PaperGrainSurface className="space-y-4 p-5">
            <h3 className="text-base font-bold text-text">{t('buttons.holdTitle')}</h3>
            <div className="flex flex-wrap items-center gap-3">
              <HoldButton
                ref={holdRef}
                label={t('buttons.holdAction')}
                onConfirm={() => setHoldCount((c) => c + 1)}
              />
              <HoldButton
                variant="primary"
                resetKey={holdResetKey}
                label={t('buttons.holdPrimaryAction')}
                onConfirm={() => setHoldCount((c) => c + 1)}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  holdRef.current?.reset();
                  setHoldResetKey((k) => k + 1);
                }}
              >
                {t('buttons.holdReset')}
              </Button>
              <span
                data-testid="hold-confirmed-count"
                className="tabular-nums text-sm font-semibold text-text-muted"
              >
                {t('buttons.holdCount', { count: holdCount })}
              </span>
            </div>

            <div className="pt-2">
              <Toggle
                checked={autoRenew}
                onChange={setAutoRenew}
                label={t('toggle.label')}
                description={t('toggle.description')}
              />
            </div>
          </PaperGrainSurface>
        </div>

        <PaperGrainSurface className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex flex-wrap items-center gap-6">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase text-text-muted">
                {t('odometer.unitLabel')}
              </p>
              <div className="flex items-center gap-2">
                <Odometer
                  value={rollUnits}
                  locale={locale}
                  className="text-2xl text-text"
                />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setRollUnits((v) => v + 1)}
                >
                  {t('odometer.unitInc')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setRollUnits(9)}
                >
                  {t('odometer.unitReset')}
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase text-text-muted">
                {t('odometer.label')}
              </p>
              <Odometer
                value={quotaUnits}
                locale={locale}
                prefix="Rs. "
                className="text-2xl text-primary"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setQuotaUnits((v) => v + 250)}
            >
              {t('odometer.increment')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setQuotaUnits(1250)}
            >
              {t('odometer.reset')}
            </Button>
            <Badge variant="success">{t('badges.active')}</Badge>
            <Badge variant="warning">{t('badges.pending')}</Badge>
            <Badge variant="danger">{t('badges.flagged')}</Badge>
          </div>
        </PaperGrainSurface>
      </section>
    </div>
  );
}
