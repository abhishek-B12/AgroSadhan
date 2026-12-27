'use client';

import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import {
  inspectImageMagicBytes,
  parseVendorBlockedWriteError,
  uploadProductImage,
} from '@/lib/vendor-client';
import { Button, Field, Spinner, useToast } from '@/components/ui';
import { ProductImage } from '@/components/catalog/product-image';

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function hasAllowedExtension(filename: string): boolean {
  const parts = filename.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1] : '';
  return ALLOWED_EXTENSIONS.has(ext ?? '');
}

export interface ProductImageSectionProps {
  productId: number | null;
  productTitle: string;
  imageUrl: string | null;
  selectedFile: File | null;
  disabled: boolean;
  externalError: string | null;
  showRetry: boolean;
  onFileChange: (file: File | null, clientError: string | null) => void;
  onUploaded: (nextImageUrl: string | null) => void;
  onUploadError: (message: string) => void;
}

export function ProductImageSection({
  productId,
  productTitle,
  imageUrl,
  selectedFile,
  disabled,
  externalError,
  showRetry,
  onFileChange,
  onUploaded,
  onUploadError,
}: ProductImageSectionProps) {
  const tForm = useTranslations('vendor.productForm');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const router = useRouter();
  const fileInputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [uploading, setUploading] = useState(false);
  const [signatureHint, setSignatureHint] = useState<{
    kind: 'valid' | 'mismatch';
    label: string;
  } | null>(null);

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSignatureHint(null);

    if (!file) {
      onFileChange(null, null);
      return;
    }

    if (!hasAllowedExtension(file.name)) {
      onFileChange(null, tForm('imageInvalidExtension'));
      return;
    }

    if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
      onFileChange(null, tForm('imageTooLarge'));
      return;
    }

    onFileChange(file, null);

    const reader = new FileReader();
    reader.onload = () => {
      if (!(reader.result instanceof ArrayBuffer)) {
        return;
      }
      const detected = inspectImageMagicBytes(reader.result);
      if (detected) {
        const formatLabel =
          detected === 'image/png'
            ? 'PNG'
            : detected === 'image/webp'
              ? 'WebP'
              : 'JPEG';
        setSignatureHint({
          kind: 'valid',
          label: tForm('imageHeaderValid', { format: formatLabel }),
        });
      } else {
        setSignatureHint({
          kind: 'mismatch',
          label: tForm('imageHeaderMismatch'),
        });
      }
    };
    reader.readAsArrayBuffer(file.slice(0, 12));
  };

  const handleUploadNow = async () => {
    if (!productId || !selectedFile) {
      return;
    }
    setUploading(true);
    try {
      const updated = await uploadProductImage(productId, selectedFile);
      onUploaded(updated.imageUrl);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      setSignatureHint(null);
      toast({ variant: 'success', title: tForm('imageUploadSuccess') });
      router.refresh();
    } catch (error) {
      const blocked = parseVendorBlockedWriteError(error);
      const msg = blocked
        ? blocked.message
        : error instanceof ApiError
          ? error.message
          : tForm('imageUploadError');
      onUploadError(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface-2/60 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="h-32 w-44 shrink-0 overflow-hidden rounded-md border border-border bg-surface">
          <ProductImage
            imageUrl={imageUrl}
            alt={productTitle || tForm('imageSectionHeading')}
            placeholderAlt={tForm('imagePlaceholderAlt')}
            width={320}
            height={240}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <h2 className="text-base font-bold text-text">
              {tForm('imageSectionHeading')}
            </h2>
            <p className="text-xs text-text-muted">
              {productId
                ? tForm('imageEditDescription')
                : tForm('imageCreateDescription')}
            </p>
          </div>

          <Field
            id={fileInputId}
            label={tForm('imageFileLabel')}
            hint={tForm('imageFileHint')}
            error={externalError || undefined}
          >
            <input
              ref={inputRef}
              id={fileInputId}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              disabled={disabled || uploading}
              onChange={handleFileInput}
              aria-invalid={Boolean(externalError) || undefined}
              className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text file:mr-3 file:rounded-sm file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-text hover:border-text-muted cursor-pointer"
            />
          </Field>

          {selectedFile ? (
            <p className="text-xs font-medium text-text">
              {tForm('selectedFileLabel', { name: selectedFile.name })}
            </p>
          ) : null}

          {signatureHint ? (
            <p
              className={
                signatureHint.kind === 'valid'
                  ? 'text-xs font-medium text-success'
                  : 'text-xs font-medium text-warning'
              }
            >
              {signatureHint.label}
            </p>
          ) : null}

          {productId !== null ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant={showRetry ? 'primary' : 'outline'}
                size="sm"
                loading={uploading}
                disabled={disabled || uploading || !selectedFile}
                onClick={handleUploadNow}
                leftIcon={<Upload className="h-4 w-4" aria-hidden="true" />}
              >
                {showRetry
                  ? tForm('retryUploadButton')
                  : tForm('uploadImageButton')}
              </Button>
              {uploading ? (
                <span className="inline-flex items-center gap-2 text-xs text-text-muted">
                  <Spinner size="sm" label={tCommon('loading')} />
                  <span>{tForm('uploadingImageLabel')}</span>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
