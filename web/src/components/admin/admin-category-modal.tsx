'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { createAdminCategory, updateAdminCategory } from '@/lib/admin-client';
import {
  SUPPORTED_CATEGORY_ICONS,
  generateCategorySlugPreview,
} from '@/lib/admin-normalizers';
import { ApiError } from '@/lib/api-client';
import type { AdminCategory } from '@/lib/types/admin';
import { createAdminCategorySchema } from '@/lib/validation/admin';
import { CategoryIcon } from '@/components/catalog/category-icon';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export interface AdminCategoryModalProps {
  open: boolean;
  onClose: () => void;
  editingCategory: AdminCategory | null;
  onSaved: () => void;
}

export function AdminCategoryModal({
  open,
  onClose,
  editingCategory,
  onSaved,
}: AdminCategoryModalProps) {
  const t = useTranslations('admin.categories.formModal');
  const tCommon = useTranslations('common');
  const { toast } = useToast();

  const [name, setName] = useState(editingCategory?.name ?? '');
  const [slugInput, setSlugInput] = useState(editingCategory?.slug ?? '');
  const [description, setDescription] = useState(
    editingCategory?.description ?? '',
  );
  const [icon, setIcon] = useState(editingCategory?.icon ?? 'sprout');
  const [errors, setErrors] = useState<{
    name?: string;
    description?: string;
    icon?: string;
  }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(editingCategory);

  function handleNameChange(value: string) {
    setName(value);
    if (!isEdit) {
      setSlugInput(generateCategorySlugPreview(value));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setApiError(null);

    const schema = createAdminCategorySchema({
      nameLength: t('validation.nameLength'),
      descriptionMax: t('validation.descriptionMax'),
      iconInvalid: t('validation.iconInvalid'),
    });

    const parsed = schema.safeParse({ name, description, icon });
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      setErrors({
        name: flat.name?.[0],
        description: flat.description?.[0],
        icon: flat.icon?.[0],
      });
      return;
    }

    setSubmitting(true);
    try {
      if (editingCategory) {
        await updateAdminCategory(editingCategory.id, {
          name: parsed.data.name,
          description: parsed.data.description,
          icon: parsed.data.icon,
        });
        toast({
          variant: 'success',
          title: t('updatedTitle'),
          description: parsed.data.name,
        });
      } else {
        await createAdminCategory({
          name: parsed.data.name,
          description: parsed.data.description,
          icon: parsed.data.icon,
        });
        toast({
          variant: 'success',
          title: t('createdTitle'),
          description: parsed.data.name,
        });
      }
      onSaved();
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fieldErrors) {
          setErrors({
            name: error.fieldErrors.name?.[0],
            description: error.fieldErrors.description?.[0],
            icon: error.fieldErrors.icon?.[0],
          });
        }
        setApiError(error.message);
      } else {
        setApiError(tCommon('error'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? t('editTitle') : t('createTitle')}
      description={isEdit ? t('editSubtitle') : t('createSubtitle')}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            {tCommon('cancel')}
          </Button>
          <Button
            type="submit"
            form="admin-category-form"
            loading={submitting}
          >
            {isEdit ? tCommon('save') : t('createButton')}
          </Button>
        </div>
      }
    >
      <form
        id="admin-category-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <Field label={t('nameLabel')} error={errors.name} required>
          <Input
            aria-label={t('nameLabel')}
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder={t('namePlaceholder')}
            maxLength={100}
            disabled={submitting}
          />
        </Field>

        <Field
          label={t('slugLabel')}
          hint={t('slugServerHint')}
        >
          <Input
            aria-label={t('slugLabel')}
            value={slugInput}
            readOnly
            disabled
          />
        </Field>

        <Field label={t('iconLabel')} error={errors.icon}>
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-primary">
              <CategoryIcon iconName={icon} className="h-5 w-5" />
            </span>
            <Select
              aria-label={t('iconLabel')}
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
              disabled={submitting}
              className="flex-1"
            >
              {SUPPORTED_CATEGORY_ICONS.map((iconName) => (
                <option key={iconName} value={iconName}>
                  {t(`icons.${iconName}`)}
                </option>
              ))}
            </Select>
          </div>
        </Field>

        <Field
          label={t('descriptionLabel')}
          error={errors.description}
        >
          <Textarea
            aria-label={t('descriptionLabel')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('descriptionPlaceholder')}
            maxLength={500}
            disabled={submitting}
          />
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
