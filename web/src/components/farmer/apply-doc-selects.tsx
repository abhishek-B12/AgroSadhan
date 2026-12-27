'use client';

import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { FarmerDocumentType, UserDocument } from '@/lib/types/farmer';
import type { ApplyFormValues } from '@/lib/validation/farmer';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { UploadDocumentForm } from '@/components/documents/upload-document-form';

export interface ApplyDocumentSelectsProps {
  citizenshipDocs: UserDocument[];
  landDocs: UserDocument[];
  totalDocCount: number;
  disabled: boolean;
  register: UseFormRegister<ApplyFormValues>;
  errors: FieldErrors<ApplyFormValues>;
  uploadModalType: FarmerDocumentType | null;
  onOpenModal: (type: FarmerDocumentType) => void;
  onCloseModal: () => void;
  onUploaded: (doc: UserDocument) => void;
}

export function ApplyDocumentSelects({
  citizenshipDocs,
  landDocs,
  totalDocCount,
  disabled,
  register,
  errors,
  uploadModalType,
  onOpenModal,
  onCloseModal,
  onUploaded,
}: ApplyDocumentSelectsProps) {
  const tApply = useTranslations('farmer.apply');

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-text">
          {tApply('formHeading')}
        </span>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => onOpenModal('CITIZENSHIP')}
          leftIcon={<Upload className="h-4 w-4" aria-hidden="true" />}
        >
          {tApply('uploadNewDocButton')}
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="apply-citizenship-doc"
          label={tApply('citizenshipDocLabel')}
          required
          error={errors.citizenshipDocId?.message}
        >
          <Select
            id="apply-citizenship-doc"
            disabled={disabled}
            hasError={Boolean(errors.citizenshipDocId)}
            className="min-h-[48px]"
            {...register('citizenshipDocId', { valueAsNumber: true })}
          >
            {citizenshipDocs.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.originalName}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          id="apply-land-doc"
          label={tApply('landDocLabel')}
          required
          error={errors.landCertificateDocId?.message}
        >
          <Select
            id="apply-land-doc"
            disabled={disabled}
            hasError={Boolean(errors.landCertificateDocId)}
            className="min-h-[48px]"
            {...register('landCertificateDocId', { valueAsNumber: true })}
          >
            {landDocs.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.originalName}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Modal
        open={Boolean(uploadModalType)}
        onClose={onCloseModal}
        title={tApply('uploadModalTitle')}
      >
        {uploadModalType ? (
          <UploadDocumentForm
            role="FARMER"
            existingCount={totalDocCount}
            defaultType={uploadModalType}
            onUploaded={onUploaded}
          />
        ) : null}
      </Modal>
    </>
  );
}
