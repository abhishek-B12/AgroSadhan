'use client';

import { AlertCircle, ArrowLeft, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { updateScheme } from '@/lib/officer-client';
import type { CatalogCategory, CatalogUnit, CatalogWard } from '@/lib/catalog';
import { Button, Card, CardContent, Field, Input, Select, Textarea, useToast } from '@/components/ui';

export interface EditSchemeInitialData {
  id: number;
  title: string;
  description: string;
  deadline: string;
  perFarmerLimit: number;
  totalQuota: number;
  remainingQuota: number;
  subsidyPercentage: number;
  maxAmount: number;
  standardPrice: number | null;
  wardId: number | null;
  categoryId: number;
  unitId: number;
  applicationsCount: number;
}

export function EditSchemeForm({
  scheme,
  categories,
  units,
  wards,
  municipalityParam,
}: {
  scheme: EditSchemeInitialData;
  categories: CatalogCategory[];
  units: CatalogUnit[];
  wards: CatalogWard[];
  municipalityParam?: number;
}) {
  const t = useTranslations('officer.editScheme');
  const { toast } = useToast();
  const router = useRouter();

  const hasApplications = scheme.applicationsCount > 0;
  const claimedUnits = scheme.totalQuota - scheme.remainingQuota;

  const [title, setTitle] = useState(scheme.title);
  const [description, setDescription] = useState(scheme.description);
  const [deadline, setDeadline] = useState(scheme.deadline.slice(0, 10));
  const [perFarmerLimit, setPerFarmerLimit] = useState(String(scheme.perFarmerLimit));
  const [totalQuota, setTotalQuota] = useState(String(scheme.totalQuota));
  const [subsidyPercentage, setSubsidyPercentage] = useState(String(scheme.subsidyPercentage));
  const [maxAmount, setMaxAmount] = useState(String(scheme.maxAmount));
  const [standardPrice, setStandardPrice] = useState(scheme.standardPrice !== null ? String(scheme.standardPrice) : '');
  const [wardId, setWardId] = useState(scheme.wardId ? String(scheme.wardId) : '');
  const [categoryId, setCategoryId] = useState(String(scheme.categoryId));
  const [unitId, setUnitId] = useState(String(scheme.unitId));

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const backHref = municipalityParam
    ? `/officer/schemes?municipalityId=${municipalityParam}`
    : '/officer/schemes';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim(),
        deadline,
        perFarmerLimit: Number(perFarmerLimit),
        totalQuota: Number(totalQuota),
      };
      if (!hasApplications) {
        payload.subsidyPercentage = Number(subsidyPercentage);
        payload.maxAmount = Number(maxAmount);
        payload.standardPrice = standardPrice.trim() ? Number(standardPrice) : null;
        payload.wardId = wardId ? Number(wardId) : null;
        payload.categoryId = Number(categoryId);
        payload.unitId = Number(unitId);
      }
      await updateScheme(scheme.id, payload);
      toast({ variant: 'success', title: t('saveSuccess') });
      router.push(backHref);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldDetail = error.fieldErrors
          ? Object.values(error.fieldErrors).flat().join(' ')
          : '';
        setErrorMsg(fieldDetail || error.message);
      } else {
        setErrorMsg(t('saveError'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Link href={backHref} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{t('backLink')}</span>
      </Link>

      {hasApplications ? (
        <div role="note" className="flex items-start gap-2.5 rounded-md border border-warning/40 bg-warning-soft px-3.5 py-2.5 text-sm text-text">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{t('lockedNotice', { count: scheme.applicationsCount })}</span>
        </div>
      ) : null}

      {errorMsg ? (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-text">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <Card>
        <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field id="edit-title" label={t('titleLabel')} required className="sm:col-span-2">
            <Input id="edit-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </Field>
          <Field id="edit-desc" label={t('descriptionLabel')} required className="sm:col-span-2">
            <Textarea id="edit-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} required />
          </Field>
          <Field id="edit-deadline" label={t('deadlineLabel')} required>
            <Input id="edit-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} required />
          </Field>
          <Field id="edit-limit" label={t('perFarmerLimitLabel')} required>
            <Input id="edit-limit" type="number" min={1} value={perFarmerLimit} onChange={(e) => setPerFarmerLimit(e.target.value)} required />
          </Field>
          <Field
            id="edit-quota"
            label={t('totalQuotaLabel')}
            hint={t('quotaFloorHint', { claimed: claimedUnits })}
            required
          >
            <Input id="edit-quota" type="number" min={Math.max(1, claimedUnits)} value={totalQuota} onChange={(e) => setTotalQuota(e.target.value)} required />
          </Field>
          <Field id="edit-rate" label={t('rateLabel')} hint={hasApplications ? t('lockedFieldHint') : undefined}>
            <Input id="edit-rate" type="number" step="0.01" disabled={hasApplications} value={subsidyPercentage} onChange={(e) => setSubsidyPercentage(e.target.value)} />
          </Field>
          <Field id="edit-max" label={t('maxGrantLabel')} hint={hasApplications ? t('lockedFieldHint') : undefined}>
            <Input id="edit-max" type="number" step="0.01" disabled={hasApplications} value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} />
          </Field>
          <Field id="edit-price" label={t('benchmarkPriceLabel')} hint={hasApplications ? t('lockedFieldHint') : undefined}>
            <Input id="edit-price" type="number" step="0.01" disabled={hasApplications} value={standardPrice} onChange={(e) => setStandardPrice(e.target.value)} />
          </Field>
          <Field id="edit-ward" label={t('wardLabel')} hint={hasApplications ? t('lockedFieldHint') : undefined}>
            <Select id="edit-ward" disabled={hasApplications} value={wardId} onChange={(e) => setWardId(e.target.value)}>
              <option value="">{t('wholeMunicipality')}</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>{w.wardNumber}</option>
              ))}
            </Select>
          </Field>
          <Field id="edit-cat" label={t('categoryLabel')} hint={hasApplications ? t('lockedFieldHint') : undefined}>
            <Select id="edit-cat" disabled={hasApplications} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </Field>
          <Field id="edit-unit" label={t('unitLabel')} hint={hasApplications ? t('lockedFieldHint') : undefined}>
            <Select id="edit-unit" disabled={hasApplications} value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              {units.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>
              ))}
            </Select>
          </Field>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="submit" loading={saving}>{t('saveButton')}</Button>
      </div>
    </form>
  );
}
