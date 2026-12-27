import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Link } from '@/i18n/navigation';

export default async function ForbiddenPage() {
  const tForbidden = await getTranslations('forbidden');

  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <Card>
        <CardContent className="flex flex-col items-start gap-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-danger-soft text-danger">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <Badge variant="danger">{tForbidden('code')}</Badge>
          </div>

          <h1 className="text-2xl font-bold text-text">
            {tForbidden('title')}
          </h1>
          <p className="text-base text-text-muted">{tForbidden('message')}</p>

          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-contrast hover:bg-primary-hover"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{tForbidden('backHome')}</span>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
