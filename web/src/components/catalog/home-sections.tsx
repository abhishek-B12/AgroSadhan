import { AlertCircle, ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type {
  CatalogCategory,
  CatalogProduct,
  CatalogScheme,
} from '@/lib/catalog';
import { formatLocaleNumber, type AppLocale } from '@/lib/formatters';
import { Card, CardContent } from '@/components/ui/card';
import { buildSchemeCardLabels } from './catalog-labels';
import { CategoryIcon } from './category-icon';
import { ProductGrid } from './product-grid';
import { SchemeCard } from './scheme-card';

export function HomeRetryAlert({
  message,
  retryLabel,
}: {
  message: string;
  retryLabel: string;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-text"
    >
      <span className="inline-flex items-center gap-2 font-medium">
        <AlertCircle
          className="h-4 w-4 shrink-0 text-danger"
          aria-hidden="true"
        />
        <span>{message}</span>
      </span>
      <Link
        href="/"
        className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-3.5 text-sm font-semibold text-text hover:border-primary hover:text-primary"
      >
        {retryLabel}
      </Link>
    </div>
  );
}

export async function HomeSections({
  locale,
  categories,
  liveSchemes,
  featuredProducts,
}: {
  locale: AppLocale;
  categories: CatalogCategory[] | null;
  liveSchemes: CatalogScheme[] | null;
  featuredProducts: CatalogProduct[] | null;
}) {
  const [tCommon, tHome, tSchemes] = await Promise.all([
    getTranslations('common'),
    getTranslations('home'),
    getTranslations('catalog.schemes'),
  ]);

  const schemeLabels = buildSchemeCardLabels(tSchemes, locale);

  const howSteps = [
    {
      num: formatLocaleNumber(1, locale),
      title: tHome('step1Title'),
      desc: tHome('step1Desc'),
      span: 'sm:col-span-2 lg:col-span-2',
    },
    {
      num: formatLocaleNumber(2, locale),
      title: tHome('step2Title'),
      desc: tHome('step2Desc'),
      span: 'sm:col-span-1 lg:col-span-1',
    },
    {
      num: formatLocaleNumber(3, locale),
      title: tHome('step3Title'),
      desc: tHome('step3Desc'),
      span: 'sm:col-span-2 lg:col-span-3',
    },
  ];

  return (
    <>
      <section aria-labelledby="home-categories-heading" className="space-y-4">
        <div>
          <h2
            id="home-categories-heading"
            className="font-display text-xl font-bold text-text sm:text-2xl"
          >
            {tHome('categoriesTitle')}
          </h2>
          <p className="text-sm text-text-muted">
            {tHome('categoriesSubtitle')}
          </p>
        </div>

        {categories === null ? (
          <HomeRetryAlert
            message={tHome('categoriesError')}
            retryLabel={tCommon('retry')}
          />
        ) : categories.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5 text-sm text-text-muted">
            {tHome('categoriesEmpty')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/marketplace?categoryId=${cat.id}`}
                className="group rounded-lg"
              >
                <Card className="h-full transition-colors group-hover:border-primary/50 group-hover:shadow-md">
                  <CardContent className="flex items-start gap-3 p-4">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface-2 text-primary">
                      <CategoryIcon iconName={cat.icon} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-bold text-text group-hover:text-primary">
                        {cat.name}
                      </h3>
                      {cat.description ? (
                        <p className="line-clamp-2 text-xs text-text-muted">
                          {cat.description}
                        </p>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="home-schemes-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="home-schemes-heading"
              className="font-display text-xl font-bold text-text sm:text-2xl"
            >
              {tHome('schemesTitle')}
            </h2>
            <p className="text-sm text-text-muted">
              {tHome('schemesSubtitle')}
            </p>
          </div>
          <Link
            href="/subsidies"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>{tHome('schemesViewAll')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {liveSchemes === null ? (
          <HomeRetryAlert
            message={tHome('schemesError')}
            retryLabel={tCommon('retry')}
          />
        ) : liveSchemes.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5 text-sm text-text-muted">
            {tHome('schemesEmpty')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {liveSchemes.map((scheme) => (
              <SchemeCard
                key={scheme.id}
                scheme={scheme}
                locale={locale}
                labels={schemeLabels}
              />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="home-featured-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="home-featured-heading"
              className="font-display text-xl font-bold text-text sm:text-2xl"
            >
              {tHome('featuredTitle')}
            </h2>
            <p className="text-sm text-text-muted">
              {tHome('featuredSubtitle')}
            </p>
          </div>
          <Link
            href="/marketplace"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
          >
            <span>{tHome('featuredViewAll')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {featuredProducts === null ? (
          <HomeRetryAlert
            message={tHome('featuredError')}
            retryLabel={tCommon('retry')}
          />
        ) : featuredProducts.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5 text-sm text-text-muted">
            {tHome('featuredEmpty')}
          </p>
        ) : (
          <ProductGrid products={featuredProducts} locale={locale} />
        )}
      </section>

      <section aria-labelledby="home-how-heading" className="space-y-4">
        <div>
          <h2
            id="home-how-heading"
            className="font-display text-xl font-bold text-text sm:text-2xl"
          >
            {tHome('howTitle')}
          </h2>
          <p className="text-sm text-text-muted">{tHome('howSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {howSteps.map((step, index) => (
            <div key={index} className="rounded-[6px] border border-border bg-surface p-4">
              <p className="font-mono text-xs text-text-muted">{step.num}</p>
              <h3 className="mt-1 text-base font-semibold text-text">{step.title}</h3>
              <p className="mt-1 text-sm text-text-muted">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
