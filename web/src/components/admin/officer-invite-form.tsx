'use client';

import { Check, Copy, Info, MailPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Link } from '@/i18n/navigation';
import { createOfficerInvite } from '@/lib/admin-client';
import { ApiError } from '@/lib/api-client';
import { formatDate, type AppLocale } from '@/lib/formatters';
import type { CreateOfficerInviteResult } from '@/lib/types/admin';
import type { CatalogMunicipality } from '@/lib/types/catalog';
import { createOfficerInviteSchema } from '@/lib/validation/admin';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

export interface OfficerInviteFormProps {
  municipalities: CatalogMunicipality[];
  demoMode: boolean;
  locale: AppLocale;
  onCreated: () => void;
}

export function OfficerInviteForm({
  municipalities,
  demoMode,
  locale,
  onCreated,
}: OfficerInviteFormProps) {
  const t = useTranslations('admin.officers.inviteForm');
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [municipalityId, setMunicipalityId] = useState('');
  const [officerPost, setOfficerPost] = useState('');
  const [errors, setErrors] = useState<{
    email?: string;
    municipalityId?: string;
    officerPost?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Kept strictly in component state so reloading the page drops the one-time code.
  const [oneTimeResult, setOneTimeResult] =
    useState<CreateOfficerInviteResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setApiError(null);
    setCopied(false);

    const schema = createOfficerInviteSchema({
      emailInvalid: t('validation.emailInvalid'),
      municipalityRequired: t('validation.municipalityRequired'),
      postLength: t('validation.postLength'),
    });

    const parsed = schema.safeParse({
      email,
      municipalityId: Number.parseInt(municipalityId, 10),
      officerPost,
    });

    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({
        email: flat.email?.[0],
        municipalityId: flat.municipalityId?.[0],
        officerPost: flat.officerPost?.[0],
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await createOfficerInvite(parsed.data);
      setOneTimeResult(created);
      setEmail('');
      setMunicipalityId('');
      setOfficerPost('');
      toast({
        variant: 'success',
        title: t('toastTitle'),
        description: t('toastBody', { email: created.email }),
      });
      onCreated();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fieldErrors) {
          setErrors({
            email: error.fieldErrors.email?.[0],
            municipalityId: error.fieldErrors.municipalityId?.[0],
            officerPost: error.fieldErrors.officerPost?.[0],
          });
        }
        setApiError(error.message);
      } else {
        setApiError(t('genericError'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!oneTimeResult?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(oneTimeResult.inviteCode);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex items-start gap-2.5">
            <MailPlus
              className="mt-0.5 h-5 w-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-text">{t('title')}</h2>
              <p className="text-sm text-text-muted">{t('subtitle')}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid gap-4 md:grid-cols-3">
              <Field label={t('emailLabel')} error={errors.email} required>
                <Input
                  aria-label={t('emailLabel')}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('emailPlaceholder')}
                  maxLength={100}
                  disabled={submitting}
                />
              </Field>

              <Field
                label={t('municipalityLabel')}
                error={errors.municipalityId}
                required
              >
                <Select
                  aria-label={t('municipalityLabel')}
                  value={municipalityId}
                  onChange={(e) => setMunicipalityId(e.target.value)}
                  disabled={submitting}
                >
                  <option value="">{t('municipalityPlaceholder')}</option>
                  {municipalities.map((mun) => (
                    <option key={mun.id} value={String(mun.id)}>
                      {mun.name} ({mun.districtName})
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label={t('postLabel')}
                error={errors.officerPost}
                required
              >
                <Input
                  aria-label={t('postLabel')}
                  value={officerPost}
                  onChange={(e) => setOfficerPost(e.target.value)}
                  placeholder={t('postPlaceholder')}
                  maxLength={100}
                  disabled={submitting}
                />
              </Field>
            </div>

            {apiError ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {apiError}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {demoMode ? (
                <p className="inline-flex items-center gap-1.5 text-xs text-info">
                  <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t('demoHint')}</span>
                </p>
              ) : (
                <span />
              )}
              <Button type="submit" loading={submitting}>
                {t('submitButton')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {oneTimeResult ? (
        <Card role="status" className="border-success/40 bg-success-soft/25">
          <CardContent className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-text">
                  {t('oneTimeHeading', { email: oneTimeResult.email })}
                </h3>
                <p className="text-sm font-medium text-text">
                  {t('oneTimeWarning')}
                </p>
                <p className="text-xs text-text-muted">
                  {t('oneTimeMeta', {
                    municipality: oneTimeResult.municipality,
                    expiresAt: formatDate(oneTimeResult.expiresAt, locale),
                  })}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                leftIcon={
                  copied ? (
                    <Check className="h-4 w-4 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="h-4 w-4" aria-hidden="true" />
                  )
                }
                onClick={handleCopy}
              >
                {copied ? t('copiedButton') : t('copyButton')}
              </Button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3">
              <code
                data-testid="one-time-invite-code"
                className="font-mono text-base font-bold tracking-wider text-primary"
              >
                {oneTimeResult.inviteCode}
              </code>
              <Link
                href="/register/officer"
                className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
              >
                {t('officerRegisterLink')}
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
