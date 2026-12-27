'use client';

import { AlertCircle, ExternalLink, FileText, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/cn';
import { deleteDocument, documentFileProxyUrl } from '@/lib/farmer-client';
import {
  formatDate,
  formatLocaleNumber,
  type AppLocale,
} from '@/lib/formatters';
import type { DocumentOwnerRole, UserDocument } from '@/lib/types/farmer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { HoldButton, type HoldButtonHandle } from '@/components/ui/hold-button';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { UploadDocumentForm } from './upload-document-form';

function formatFileSize(bytes: number, locale: AppLocale): string {
  if (bytes >= 1024 * 1024) {
    const mb = (bytes / (1024 * 1024)).toFixed(2);
    return `${formatLocaleNumber(Number(mb), locale)} MB`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${formatLocaleNumber(kb, locale)} KB`;
}

export interface DocumentsManagerProps {
  role: DocumentOwnerRole;
  initialDocuments: UserDocument[];
  locale: AppLocale;
  isVerified: boolean;
}

export function DocumentsManager({
  role,
  initialDocuments,
  locale,
  isVerified,
}: DocumentsManagerProps) {
  const tDocs = useTranslations('documents');
  const tCommon = useTranslations('common');
  const { toast } = useToast();
  const router = useRouter();

  const [prevInitial, setPrevInitial] = useState(initialDocuments);
  const [documents, setDocuments] = useState<UserDocument[]>(initialDocuments);
  const [deleteTarget, setDeleteTarget] = useState<UserDocument | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const holdButtonRef = useRef<HoldButtonHandle>(null);

  if (initialDocuments !== prevInitial) {
    setPrevInitial(initialDocuments);
    setDocuments(initialDocuments);
  }

  const handleUploaded = (doc: UserDocument) => {
    setDocuments((prev) => [doc, ...prev]);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteDocument(deleteTarget.id);
      setDocuments((prev) =>
        prev.filter((item) => item.id !== deleteTarget.id),
      );
      toast({
        variant: 'success',
        title: tDocs('deleteSuccess'),
      });
      setDeleteTarget(null);
      router.refresh();
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : tDocs('deleteError');
      setDeleteError(msg);
      holdButtonRef.current?.reset();
      toast({ variant: 'danger', title: msg });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-5">
          <h2 className="text-lg font-bold text-text">
            {tDocs('uploadHeading')}
          </h2>
          <UploadDocumentForm
            role={role}
            existingCount={documents.length}
            onUploaded={handleUploaded}
          />
        </CardContent>
      </Card>

      {isVerified ? (
        <p className="rounded-md border border-info/30 bg-info-soft px-4 py-3 text-sm text-text">
          {tDocs('verifiedDeleteNotice')}
        </p>
      ) : null}

      {deleteError && !deleteTarget ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <span>{deleteError}</span>
        </div>
      ) : null}

      <section aria-labelledby="uploaded-docs-heading" className="space-y-3">
        <h2 id="uploaded-docs-heading" className="text-lg font-bold text-text">
          {tDocs('listHeading')}
        </h2>

        {documents.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title={tDocs('emptyTitle')}
            description={tDocs(`roles.${role}.emptyDescription`)}
          />
        ) : (
          <ul className="space-y-3">
            {documents.map((doc) => (
              <li key={doc.id}>
                <Card>
                  <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">
                          {tDocs(`docTypes.${doc.type}`)}
                        </Badge>
                        <span className="text-xs text-text-muted">
                          {formatFileSize(doc.sizeBytes, locale)} ·{' '}
                          {formatDate(doc.createdAt, locale)}
                        </span>
                      </div>
                      <p className="break-all text-sm font-semibold text-text">
                        {doc.originalName}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <a
                        href={documentFileProxyUrl(doc.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-3.5 text-sm font-semibold text-primary hover:border-primary',
                          role === 'FARMER' ? 'min-h-[48px]' : 'min-h-[44px]',
                        )}
                      >
                        <span>{tDocs('viewButton')}</span>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>

                      <Button
                        type="button"
                        variant="outline"
                        size={role === 'FARMER' ? 'lg' : 'sm'}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(doc);
                        }}
                        leftIcon={
                          <Trash2
                            className="h-4 w-4 text-danger"
                            aria-hidden="true"
                          />
                        }
                      >
                        {tDocs('deleteButton')}
                      </Button>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        title={tDocs('confirmDeleteTitle')}
        description={
          deleteTarget
            ? tDocs('confirmDeleteBody', { name: deleteTarget.originalName })
            : undefined
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size={role === 'FARMER' ? 'lg' : 'md'}
              disabled={deleting}
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
            >
              {tCommon('cancel')}
            </Button>
            {role === 'FARMER' ? (
              <HoldButton
                ref={holdButtonRef}
                resetKey={deleteTarget?.id ?? 'none'}
                variant="danger"
                disabled={deleting}
                label={tDocs('confirmDeleteButton')}
                holdingLabel={tDocs('confirmDeleteHolding')}
                confirmedLabel={tDocs('deletingLabel')}
                onConfirm={handleConfirmDelete}
                buttonClassName="min-h-[48px]"
              />
            ) : (
              <Button
                type="button"
                variant="danger"
                loading={deleting}
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                {tDocs('confirmDeleteButton')}
              </Button>
            )}
          </>
        }
      >
        {deleteError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-danger/40 bg-danger-soft px-3.5 py-2.5 text-sm text-text"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-danger"
              aria-hidden="true"
            />
            <span>{deleteError}</span>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
