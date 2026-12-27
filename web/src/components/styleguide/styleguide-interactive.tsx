'use client';

import { CheckCircle2, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  EmptyState,
  Modal,
  Pagination,
  Skeleton,
  Spinner,
  Tabs,
  useToast,
} from '@/components/ui';
import {
  formatDate,
  formatNPR,
  normalizeDigits,
  type AppLocale,
} from '@/lib/formatters';

export function StyleguideInteractiveSection() {
  const locale = useLocale() as AppLocale;
  const tStyle = useTranslations('styleguide');
  const tCommon = useTranslations('common');
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(2);

  return (
    <>
      <section aria-labelledby="sg-overlays" className="space-y-4">
        <h2 id="sg-overlays" className="text-xl font-semibold text-text">
          {tStyle('overlaysHeading')}
        </h2>
        <Card>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setModalOpen(true)}>
                {tStyle('openModal')}
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  toast({
                    variant: 'success',
                    title: tStyle('toastSuccessMessage'),
                  })
                }
              >
                {tStyle('showToastSuccess')}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  toast({
                    variant: 'danger',
                    title: tStyle('toastDangerMessage'),
                  })
                }
              >
                {tStyle('showToastDanger')}
              </Button>
            </div>

            <Tabs
              ariaLabel="Styleguide tabs"
              items={[
                {
                  id: 'details',
                  label: tStyle('tabDetails'),
                  content: (
                    <p className="text-sm text-text">
                      {tStyle('modalDescription')}
                    </p>
                  ),
                },
                {
                  id: 'docs',
                  label: tStyle('tabDocuments'),
                  content: (
                    <p className="text-sm text-text">
                      Citizenship PDF/PNG/JPG + Lalpurja certificate.
                    </p>
                  ),
                },
                {
                  id: 'history',
                  label: tStyle('tabHistory'),
                  content: (
                    <p className="inline-flex items-center gap-2 text-sm text-success">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Ready for officer verification.</span>
                    </p>
                  ),
                },
              ]}
            />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="sg-states" className="space-y-4">
        <h2 id="sg-states" className="text-xl font-semibold text-text">
          {tStyle('statesHeading')}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <Spinner size="md" label={tCommon('loading')} />
                <span className="text-sm text-text-muted">
                  {tCommon('loading')}
                </span>
              </div>
              <div className="space-y-2">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
              <Pagination page={page} totalPages={5} onPageChange={setPage} />
            </CardContent>
          </Card>

          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title={tStyle('emptyTitle')}
            description={tStyle('emptyDescription')}
            action={
              <Button variant="outline" size="sm">
                {tStyle('emptyAction')}
              </Button>
            }
          />
        </div>
      </section>

      <section aria-labelledby="sg-formatters" className="space-y-4">
        <h2 id="sg-formatters" className="text-xl font-semibold text-text">
          {tStyle('formattersHeading')}
        </h2>
        <Card>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-text-muted">formatNPR(123456)</p>
              <p className="font-semibold text-text">{formatNPR(123456)}</p>
            </div>
            <div>
              <p className="text-text-muted">formatDate ({locale})</p>
              <p className="font-semibold text-text">
                {formatDate('2026-04-15T10:00:00Z', locale)}
              </p>
            </div>
            <div>
              <p className="text-text-muted">normalizeDigits(९८४१२३४५६७)</p>
              <p className="font-semibold text-text">
                {normalizeDigits('९८४१२३४५६७')}
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={tStyle('modalTitle')}
        description={tStyle('modalDescription')}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {tCommon('cancel')}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setModalOpen(false);
                toast({
                  variant: 'success',
                  title: tStyle('toastSuccessMessage'),
                });
              }}
            >
              {tCommon('submit')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-muted">
          AgroSadhan municipal grants keep a digital audit trail in Nepali and
          English.
        </p>
      </Modal>
    </>
  );
}
