'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Field,
  Input,
  PasswordInput,
  Select,
  Textarea,
} from '@/components/ui';
import { StyleguideInteractiveSection } from './styleguide-interactive';

const SWATCH_TOKENS = [
  {
    name: 'bg',
    bgClass: 'bg-bg',
    fgClass: 'text-text',
    hexLight: '#faf7f1',
    hexDark: '#14130f',
  },
  {
    name: 'surface',
    bgClass: 'bg-surface',
    fgClass: 'text-text',
    hexLight: '#fffdf8',
    hexDark: '#1d1b16',
  },
  {
    name: 'surface-2',
    bgClass: 'bg-surface-2',
    fgClass: 'text-text',
    hexLight: '#f1ece1',
    hexDark: '#26231c',
  },
  {
    name: 'primary',
    bgClass: 'bg-primary',
    fgClass: 'text-primary-contrast',
    hexLight: '#26653b',
    hexDark: '#63c180',
  },
  {
    name: 'accent-soft / primary',
    bgClass: 'bg-accent-soft',
    fgClass: 'text-primary',
    hexLight: '#e4efe6 / #26653b',
    hexDark: '#1a2d1f / #63c180',
  },
  {
    name: 'danger-soft / danger',
    bgClass: 'bg-danger-soft',
    fgClass: 'text-danger',
    hexLight: '#fbe8e7 / #9e2f2c',
    hexDark: '#361b1a / #e47e78',
  },
  {
    name: 'success-soft / success',
    bgClass: 'bg-success-soft',
    fgClass: 'text-success',
    hexLight: '#e4efe6 / #236238',
    hexDark: '#1a2d1f / #63c180',
  },
  {
    name: 'warning-soft / warning',
    bgClass: 'bg-warning-soft',
    fgClass: 'text-warning',
    hexLight: '#f8eedb / #8a5714',
    hexDark: '#312613 / #d9a14a',
  },
  {
    name: 'info-soft / info',
    bgClass: 'bg-info-soft',
    fgClass: 'text-info',
    hexLight: '#e7eff8 / #2b5380',
    hexDark: '#18273b / #7aaae0',
  },
] as const;

export function StyleguideShowcase() {
  const tStyle = useTranslations('styleguide');
  const tCommon = useTranslations('common');
  const tVal = useTranslations('validation');

  const [samplePassword, setSamplePassword] = useState('Agro2026!');

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <h1 className="text-2xl font-bold text-text sm:text-3xl">
          {tStyle('title')}
        </h1>
        <p className="max-w-3xl text-base text-text-muted">
          {tStyle('subtitle')}
        </p>
      </header>

      <section aria-labelledby="sg-tokens" className="space-y-4">
        <h2 id="sg-tokens" className="text-xl font-semibold text-text">
          {tStyle('tokensHeading')}
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SWATCH_TOKENS.map((swatch) => (
            <div
              key={swatch.name}
              className={`rounded-md border border-border p-4 ${swatch.bgClass} ${swatch.fgClass}`}
            >
              <p className="text-sm font-bold">{swatch.name}</p>
              <p className="mt-1 text-xs opacity-90">
                {swatch.hexLight} | {swatch.hexDark}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="sg-buttons" className="space-y-4">
        <h2 id="sg-buttons" className="text-xl font-semibold text-text">
          {tStyle('buttonsHeading')}
        </h2>
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button variant="primary">{tStyle('samplePrimary')}</Button>
            <Button variant="secondary">{tStyle('sampleSecondary')}</Button>
            <Button variant="outline">{tStyle('sampleOutline')}</Button>
            <Button variant="ghost">{tStyle('sampleGhost')}</Button>
            <Button variant="danger">{tStyle('sampleDanger')}</Button>
            <Button variant="primary" loading>
              {tStyle('sampleLoading')}
            </Button>
            <Button variant="outline" size="sm">
              {tCommon('filter')}
            </Button>
            <Button variant="primary" size="lg">
              {tCommon('submit')}
            </Button>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="sg-forms" className="space-y-4">
        <h2 id="sg-forms" className="text-xl font-semibold text-text">
          {tStyle('formsHeading')}
        </h2>
        <Card>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <Field label="Phone" hint={tVal('phone')} required>
              <Input type="tel" defaultValue="9841234567" />
            </Field>

            <Field label="Email" error={tVal('email')}>
              <Input type="email" defaultValue="invalid-email" />
            </Field>

            <Field label="Password" hint={tVal('password')} required>
              <PasswordInput
                value={samplePassword}
                onChange={(event) => setSamplePassword(event.target.value)}
                showStrengthHint
              />
            </Field>

            <Field label="Municipality">
              <Select defaultValue="BMC-01">
                <option value="BMC-01">Bharatpur Metropolitan City</option>
                <option value="KMC-01">Kathmandu Metropolitan City</option>
              </Select>
            </Field>

            <Field label="Remarks" className="md:col-span-2">
              <Textarea placeholder="Enter land holding details..." />
            </Field>

            <div className="md:col-span-2">
              <Checkbox
                label="Confirm citizenship and Lalpurja scans are valid"
                description="Municipal agriculture officers review attached scans before approval."
                defaultChecked
              />
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="sg-badges" className="space-y-4">
        <h2 id="sg-badges" className="text-xl font-semibold text-text">
          {tStyle('badgesHeading')}
        </h2>
        <Card>
          <CardHeader>
            <CardTitle>Power Tiller Matching Grant</CardTitle>
            <CardDescription>
              Bharatpur Metropolitan City — Ward 2
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">Neutral</Badge>
            <Badge variant="success">Verified</Badge>
            <Badge variant="warning">Pending</Badge>
            <Badge variant="danger">Rejected</Badge>
            <Badge variant="info">Active Scheme</Badge>
          </CardContent>
          <CardFooter>
            <Button variant="outline">{tCommon('cancel')}</Button>
            <Button variant="primary">{tCommon('save')}</Button>
          </CardFooter>
        </Card>
      </section>

      <StyleguideInteractiveSection />
    </div>
  );
}
