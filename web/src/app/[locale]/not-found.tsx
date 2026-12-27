import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Card, CardContent } from '@/components/ui/card';

export default function LocaleNotFoundPage() {
  const tErrors = useTranslations('errors');
  const tCommon = useTranslations('common');

  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <Card>
        <CardContent className="flex flex-col items-start gap-4 p-6">
          <h1 className="text-2xl font-bold text-text">404</h1>
          <p className="text-base text-text-muted">{tErrors('notFound')}</p>
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-contrast hover:bg-primary-hover"
          >
            {tCommon('back')}
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
