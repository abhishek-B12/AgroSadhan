'use client';

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';
import { adminSetUserWard } from '@/lib/admin-client';
import { ApiError } from '@/lib/api-client';
import {
  fetchWardsByMunicipality,
  type WardOption,
} from '@/lib/auth-client';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { AdminSetWardResult } from '@/lib/types/admin';
import type { CatalogMunicipality } from '@/lib/types/catalog';
import { createAdminWardSchema } from '@/lib/validation/admin';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';

export interface UserWardModalProps {
  open: boolean;
  onClose: () => void;
  userId: number;
  displayName: string;
  currentMunicipalityName?: string | null;
  currentWardNumber?: number | null;
  municipalities: CatalogMunicipality[];
  locale: AppLocale;
  onCompleted: (result: AdminSetWardResult) => void;
}

export function UserWardModal({
  open,
  onClose,
  userId,
  displayName,
  currentMunicipalityName,
  currentWardNumber,
  municipalities,
  locale,
  onCompleted,
}: UserWardModalProps) {
  const t = useTranslations('admin.users.wardModal');
  const tCommon = useTranslations('common');
  const { toast } = useToast();

  const [municipalityId, setMunicipalityId] = useState<string>('');
  const [wardId, setWardId] = useState<string>('');
  const [wards, setWards] = useState<WardOption[]>([]);
  const [loadingWards, setLoadingWards] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    municipalityId?: string;
    wardId?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const munRequestRef = useRef(0);

  async function handleMunicipalityChange(nextMunId: string) {
    setMunicipalityId(nextMunId);
    setWardId('');
    setWards([]);
    setFieldErrors((prev) => ({ ...prev, municipalityId: undefined, wardId: undefined }));

    const munNum = Number.parseInt(nextMunId, 10);
    if (!Number.isInteger(munNum) || munNum <= 0) {
      return;
    }

    const requestToken = ++munRequestRef.current;
    setLoadingWards(true);
    try {
      const list = await fetchWardsByMunicipality(munNum);
      if (munRequestRef.current === requestToken) {
        setWards(list);
      }
    } catch {
      if (munRequestRef.current === requestToken) {
        setWards([]);
      }
    } finally {
      if (munRequestRef.current === requestToken) {
        setLoadingWards(false);
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApiError(null);
    setFieldErrors({});

    const parsedMun = Number.parseInt(municipalityId, 10);
    const parsedWard = Number.parseInt(wardId, 10);
    const schema = createAdminWardSchema({
      municipalityRequired: t('municipalityRequired'),
      wardRequired: t('wardRequired'),
    });

    const validation = schema.safeParse({
      municipalityId: parsedMun,
      wardId: parsedWard,
    });
    if (!validation.success) {
      const flat = validation.error.flatten().fieldErrors;
      setFieldErrors({
        municipalityId: flat.municipalityId?.[0],
        wardId: flat.wardId?.[0],
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await adminSetUserWard(userId, validation.data.wardId);
      const countText = formatLocaleNumber(result.cancelledClaims, locale, 0);
      toast({
        variant: 'success',
        title: t('successTitle'),
        description: t('successBody', {
          municipality: result.municipality,
          count: countText,
        }),
      });
      onCompleted(result);
      onClose();
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : t('genericError');
      setApiError(msg);
      toast({ variant: 'danger', title: t('errorTitle'), description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('title', { name: displayName })}
      description={
        currentMunicipalityName && currentWardNumber !== null && currentWardNumber !== undefined
          ? t('currentPlace', {
              municipality: currentMunicipalityName,
              ward: formatLocaleNumber(currentWardNumber, locale, 0),
            })
          : t('currentPlaceUnknown', { id: String(userId) })
      }
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" form="admin-ward-form" loading={submitting}>
            {t('confirmButton')}
          </Button>
        </div>
      }
    >
      <form
        id="admin-ward-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <div className="flex items-start gap-2.5 rounded-md border border-warning/30 bg-warning-soft/50 p-3 text-sm text-text">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-warning"
            aria-hidden="true"
          />
          <p>{t('effectWarning')}</p>
        </div>

        <Field
          label={t('municipalityLabel')}
          error={fieldErrors.municipalityId}
          required
        >
          <Select
            aria-label={t('municipalityLabel')}
            value={municipalityId}
            onChange={(e) => void handleMunicipalityChange(e.target.value)}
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

        <Field label={t('wardLabel')} error={fieldErrors.wardId} required>
          <Select
            aria-label={t('wardLabel')}
            value={wardId}
            onChange={(e) => setWardId(e.target.value)}
            disabled={!municipalityId || loadingWards || submitting}
          >
            <option value="">
              {loadingWards ? tCommon('loading') : t('wardPlaceholder')}
            </option>
            {wards.map((w) => (
              <option key={w.id} value={String(w.id)}>
                {t('wardOption', {
                  number: formatLocaleNumber(w.wardNumber, locale, 0),
                })}
              </option>
            ))}
          </Select>
        </Field>

        {apiError ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {apiError}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
