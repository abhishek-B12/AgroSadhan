'use client';

import { Info, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { deleteAdminCategory } from '@/lib/admin-client';
import { ApiError } from '@/lib/api-client';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import type { AdminCategory } from '@/lib/types/admin';
import { AdminCategoryModal } from './admin-category-modal';
import { CategoryIcon } from '@/components/catalog/category-icon';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LazyHoldButton } from '@/components/ui/lazy-actions';
import { ConsoleLedgerTable } from '@/components/ui/ledger-list';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';

export interface AdminCategoriesViewProps {
  categories: AdminCategory[];
  locale: AppLocale;
}

export function AdminCategoriesView({
  categories,
  locale,
}: AdminCategoriesViewProps) {
  const t = useTranslations('admin.categories');
  const tCommon = useTranslations('common');
  const router = useRouter();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCategory | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteAdminCategory(deleteTarget.id);
      toast({
        variant: 'success',
        title: t('deleteModal.successTitle'),
        description: deleteTarget.name,
      });
      setDeleteTarget(null);
      router.refresh();
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : tCommon('error');
      setDeleteError(msg);
      toast({
        variant: 'danger',
        title: t('deleteModal.blockedTitle'),
        description: msg,
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Badge variant="neutral">
          {t('totalCount', {
            count: formatLocaleNumber(categories.length, locale, 0),
          })}
        </Badge>
        <Button
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          {t('newButton')}
        </Button>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-sm">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" aria-hidden="true" />
        <p className="text-text-muted">{t('gapNoticeBody')}</p>
      </div>

      {categories.length === 0 ? (
        <EmptyState
          icon={<Tags className="h-6 w-6" />}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
        />
      ) : (
        <>
          <div className="grid gap-3 md:hidden">
            {categories.map((cat) => (
              <Card key={cat.id} data-category-id={cat.id}>
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-2 text-primary">
                      <CategoryIcon iconName={cat.icon} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-base font-semibold text-text">
                        {cat.name}
                      </h2>
                      <p className="font-mono text-xs text-text-muted">
                        #{cat.id} · {cat.slug}
                      </p>
                      <p className="text-xs text-text-muted">
                        {cat.description || t('noDescription')}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Pencil className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => {
                        setEditing(cat);
                        setFormOpen(true);
                      }}
                    >
                      {t('editButton')}
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(cat);
                      }}
                    >
                      {t('deleteButton')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <ConsoleLedgerTable
            caption={t('totalCount', { count: formatLocaleNumber(categories.length, locale, 0) })}
            className="hidden md:block"
          >
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Category</th>
                <th scope="col">Slug</th>
                <th scope="col">Description</th>
                <th scope="col" className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => (
                <tr
                  key={cat.id}
                  data-category-id={cat.id}
                  className="hover:bg-surface-2/60"
                >
                  <td className="font-mono text-xs tabular-nums text-text-muted">
                    #{cat.id}
                  </td>
                  <td>
                    <div className="flex items-center gap-2 font-semibold text-text">
                      <CategoryIcon iconName={cat.icon} className="h-4 w-4 text-primary" />
                      <span>{cat.name}</span>
                    </div>
                  </td>
                  <td className="font-mono text-xs text-text-muted">
                    {cat.slug}
                  </td>
                  <td className="max-w-[300px] truncate text-text-muted">
                    {cat.description || t('noDescription')}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        leftIcon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => {
                          setEditing(cat);
                          setFormOpen(true);
                        }}
                      >
                        {t('editButton')}
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(cat);
                        }}
                      >
                        {t('deleteButton')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </ConsoleLedgerTable>
        </>
      )}

      {formOpen ? (
        <AdminCategoryModal
          key={editing ? `edit-${editing.id}` : 'create-new'}
          open
          onClose={() => setFormOpen(false)}
          editingCategory={editing}
          onSaved={() => router.refresh()}
        />
      ) : null}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
        title={t('deleteModal.title')}
        description={deleteTarget?.name}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError(null);
              }}
              disabled={deleting}
            >
              {tCommon('cancel')}
            </Button>
            {deleteTarget ? (
              <LazyHoldButton
                label={t('deleteModal.confirmButton')}
                variant="danger"
                disabled={deleting}
                resetKey={`${deleteTarget.id}-${deleteError ?? ''}`}
                onConfirm={() => void confirmDelete()}
              />
            ) : null}
          </div>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-text-muted">{t('deleteModal.warning')}</p>
          {deleteError ? (
            <div
              role="alert"
              className="rounded-md border border-danger/35 bg-danger-soft/50 p-3 text-sm font-medium text-danger"
            >
              {deleteError}
            </div>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
