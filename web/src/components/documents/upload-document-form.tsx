'use client';

import { Upload } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { uploadDocument } from '@/lib/farmer-client';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type {
  DocumentOwnerRole,
  UserDocument,
  UserDocumentType,
} from '@/lib/types/farmer';
import { Button, type ButtonMorphStatus } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_DOCUMENTS_PER_USER = 10;
const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png']);

const ROLE_DOCUMENT_TYPES: Record<DocumentOwnerRole, UserDocumentType[]> = {
  FARMER: ['CITIZENSHIP', 'LAND_CERTIFICATE'],
  VENDOR: ['BUSINESS_REGISTRATION'],
};

function hasAllowedExtension(filename: string): boolean {
  const parts = filename.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1] : '';
  return ALLOWED_EXTENSIONS.has(ext ?? '');
}

export interface UploadDocumentFormProps {
  role: DocumentOwnerRole;
  existingCount: number;
  defaultType?: UserDocumentType;
  onUploaded?: (doc: UserDocument) => void;
}

export function UploadDocumentForm({
  role,
  existingCount,
  defaultType,
  onUploaded,
}: UploadDocumentFormProps) {
  const tDocs = useTranslations('documents');
  const tCommon = useTranslations('common');
  const rawLocale = useLocale();
  const locale: AppLocale = rawLocale === 'ne' ? 'ne' : 'en';
  const { toast } = useToast();
  const router = useRouter();

  const allowedTypes = ROLE_DOCUMENT_TYPES[role];
  const initialType =
    defaultType && allowedTypes.includes(defaultType)
      ? defaultType
      : allowedTypes[0];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const typeSelectId = useId();
  const fileInputId = useId();

  const [docType, setDocType] = useState<UserDocumentType>(initialType);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [typeError, setTypeError] = useState<string | undefined>(undefined);
  const [fileError, setFileError] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [morphStatus, setMorphStatus] = useState<ButtonMorphStatus>('idle');

  const activeDocType = allowedTypes.includes(docType)
    ? docType
    : allowedTypes[0];
  const atDocumentCap = existingCount >= MAX_DOCUMENTS_PER_USER;

  const validateSelectedFile = (file: File | null): string | undefined => {
    if (atDocumentCap) {
      return tDocs('errorCapReached');
    }
    if (!file) {
      return tDocs('errorFileRequired');
    }
    if (!hasAllowedExtension(file.name)) {
      return tDocs('errorInvalidExtension');
    }
    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return tDocs('errorFileTooLarge');
    }
    return undefined;
  };

  useEffect(() => {
    const preselected = fileInputRef.current?.files?.[0] ?? null;
    if (!preselected) return;
    setSelectedFile(preselected);
    if (atDocumentCap) {
      setFileError(tDocs('errorCapReached'));
    } else if (!hasAllowedExtension(preselected.name)) {
      setFileError(tDocs('errorInvalidExtension'));
    } else if (preselected.size <= 0 || preselected.size > MAX_FILE_BYTES) {
      setFileError(tDocs('errorFileTooLarge'));
    } else {
      setFileError(undefined);
    }
  }, [atDocumentCap, tDocs]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (!file) {
      setFileError(undefined);
      return;
    }
    setFileError(validateSelectedFile(file));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTypeError(undefined);

    const fileToUpload =
      selectedFile ?? fileInputRef.current?.files?.[0] ?? null;
    if (fileToUpload && fileToUpload !== selectedFile) {
      setSelectedFile(fileToUpload);
    }

    const validationError = validateSelectedFile(fileToUpload);
    if (validationError || !fileToUpload) {
      setFileError(validationError ?? tDocs('errorFileRequired'));
      setMorphStatus('error');
      return;
    }

    setFileError(undefined);
    setUploading(true);
    setMorphStatus('loading');
    try {
      const created = await uploadDocument(activeDocType, fileToUpload);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setMorphStatus('success');
      toast({
        variant: 'success',
        title: tDocs('uploadSuccess'),
      });
      onUploaded?.(created);
      router.refresh();
    } catch (error) {
      setMorphStatus('error');
      if (error instanceof ApiError) {
        const typeFieldErr = error.fieldErrors?.type?.[0];
        const fileFieldErr = error.fieldErrors?.file?.[0];
        if (typeFieldErr) {
          setTypeError(typeFieldErr);
        }
        setFileError(fileFieldErr || error.message || tDocs('uploadError'));
        return;
      }
      setFileError(tDocs('uploadError'));
    } finally {
      setUploading(false);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
        <span>{tDocs('uploadLimitsHint')}</span>
        <span>
          {tDocs('documentCountLabel', {
            count: formatLocaleNumber(existingCount, locale),
            max: formatLocaleNumber(MAX_DOCUMENTS_PER_USER, locale),
          })}
        </span>
      </div>

      <Field
        id={typeSelectId}
        label={tDocs('typeLabel')}
        required
        error={typeError}
      >
        <Select
          id={typeSelectId}
          value={activeDocType}
          disabled={uploading}
          hasError={Boolean(typeError)}
          className={role === 'FARMER' ? 'min-h-[48px]' : undefined}
          onChange={(event) => {
            setMorphStatus('idle');
            setDocType(event.target.value as UserDocumentType);
          }}
        >
          {allowedTypes.map((typeOption) => (
            <option key={typeOption} value={typeOption}>
              {tDocs(`docTypes.${typeOption}`)}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        id={fileInputId}
        label={tDocs('fileLabel')}
        hint={tDocs(`roles.${role}.fileHint`)}
        required
        error={fileError}
      >
        <input
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          disabled={uploading}
          onChange={handleFileChange}
          aria-invalid={Boolean(fileError) || undefined}
          aria-describedby={fileError ? `${fileInputId}-error` : undefined}
          className="min-h-[48px] w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text file:mr-3 file:rounded-sm file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-text hover:border-text-muted cursor-pointer"
        />
      </Field>

      <div className="flex items-center gap-3">
        <Button
          type="submit"
          size={role === 'FARMER' ? 'lg' : 'md'}
          morphStatus={uploading ? 'loading' : morphStatus}
          disabled={uploading}
          leftIcon={<Upload className="h-4 w-4" aria-hidden="true" />}
        >
          {tDocs('uploadButton')}
        </Button>

        {uploading ? (
          <span className="inline-flex items-center gap-2 text-sm text-text-muted">
            <Spinner size="sm" label={tCommon('loading')} />
            <span>{tDocs('uploadingLabel')}</span>
          </span>
        ) : null}
      </div>
    </form>
  );
}
