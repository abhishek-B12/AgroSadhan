import { getTranslations } from 'next-intl/server';
import { BsDateDisplay } from '@/components/ui/bs-date-display';
import { Link } from '@/i18n/navigation';
import {
  getCategories,
  getProducts,
  getSchemes,
  type CatalogCategory,
  type CatalogProduct,
  type CatalogScheme,
} from '@/lib/catalog';
import { selectLiveNearestSchemes } from '@/lib/catalog-query';
import {
  formatLocaleNumber,
  formatMoney,
  type AppLocale,
} from '@/lib/formatters';
import { buildPageMetadata } from '@/lib/metadata';
import { computeSellingPrice } from '@/lib/catalog-query';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const tHome = await getTranslations({ locale, namespace: 'home' });
  return buildPageMetadata({
    locale,
    path: '',
    title: tHome('metaTitle'),
    description: tHome('metaDescription'),
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const tHome = await getTranslations('home');

  const [catRes, schemeRes, productRes] = await Promise.allSettled([
    getCategories(),
    getSchemes({ status: 'ACTIVE' }),
    getProducts({ limit: 48, page: 1 }),
  ]);

  const categories: CatalogCategory[] | null =
    catRes.status === 'fulfilled' ? catRes.value : null;
  const liveSchemes: CatalogScheme[] | null =
    schemeRes.status === 'fulfilled'
      ? selectLiveNearestSchemes(schemeRes.value, 5)
      : null;
  const allProducts: CatalogProduct[] | null =
    productRes.status === 'fulfilled' ? productRes.value.items : null;
  const listedProducts = allProducts ? allProducts.slice(0, 4) : null;

  const categoryCounts = new Map<number, number>();
  for (const prod of allProducts ?? []) {
    categoryCounts.set(
      prod.categoryId,
      (categoryCounts.get(prod.categoryId) ?? 0) + 1,
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-12">
      {/* Top split: left heading + search, right ruled notice board */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-5">
          <h1
            id="home-hero-heading"
            className="font-display text-3xl font-semibold leading-tight tracking-tight text-text sm:text-4xl lg:text-[2.6rem]"
          >
            {tHome('heroTitle')}
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-text-muted">
            {tHome('heroSubtitle')}
          </p>

          <form
            action={`/${appLocale}/marketplace`}
            method="get"
            role="search"
            className="flex max-w-md flex-col gap-2.5 sm:flex-row"
          >
            <label htmlFor="home-search-input" className="sr-only">
              {tHome('searchLabel')}
            </label>
            <input
              id="home-search-input"
              name="search"
              type="search"
              placeholder={tHome('searchPlaceholder')}
              className="min-h-[42px] min-w-0 flex-1 rounded-[4px] border border-border bg-surface px-3 text-sm text-text placeholder:text-text-muted focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[42px] shrink-0 rounded-[4px] bg-primary px-4 text-sm font-medium text-primary-contrast hover:bg-primary-hover"
            >
              {tHome('searchSubmit')}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-sm">
            <Link
              href="/marketplace"
              className="inline-flex min-h-[40px] items-center rounded-[4px] bg-text px-4 font-medium text-bg hover:opacity-90"
            >
              {tHome('browseMarketplace')}
            </Link>
            <Link
              href="/subsidies"
              className="inline-flex min-h-[40px] items-center font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              {tHome('browseSubsidies')}
            </Link>
          </div>
        </div>

        {/* Notice board: ruled ledger of live schemes */}
        <aside
          data-testid="home-notice-board"
          aria-labelledby="notice-board-heading"
          className="border-t-[1.5px] border-text pt-3"
        >
          <div className="flex items-baseline justify-between gap-2 pb-2">
            <h2
              id="notice-board-heading"
              className="font-display text-lg font-semibold text-text"
            >
              {tHome('liveSchemesTitle')}
            </h2>
            <Link
              href="/subsidies"
              className="text-xs font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
            >
              {tHome('viewAllSchemes')}
            </Link>
          </div>

          {!liveSchemes || liveSchemes.length === 0 ? (
            <p className="border-t border-border py-4 text-sm text-text-muted">
              {tHome('liveSchemesEmpty')}
            </p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {liveSchemes.map((scheme) => (
                <li key={scheme.id}>
                  <Link
                    href={`/subsidies/${scheme.id}`}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3 transition-transform duration-150 hover:translate-x-[2px]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-text-muted">
                        {scheme.municipality.name}
                        {scheme.ward
                          ? ` · ${tHome('wardPrefix', {
                              ward: formatLocaleNumber(
                                scheme.ward.wardNumber,
                                appLocale,
                              ),
                            })}`
                          : ''}
                      </p>
                      <p className="text-sm font-medium text-text group-hover:text-primary group-hover:underline underline-offset-4">
                        {scheme.title}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-mono font-semibold tabular-nums text-text">
                        {tHome('unitsLeft', {
                          count: formatLocaleNumber(
                            scheme.remainingQuota,
                            appLocale,
                          ),
                        })}
                      </p>
                      <BsDateDisplay
                        value={scheme.deadline}
                        locale={appLocale}
                        className="mt-0.5 text-right text-xs"
                      />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </section>

      {/* Steps as numbered running text, no icons */}
      <section aria-labelledby="how-it-works-heading" className="border-t border-border pt-8">
        <h2
          id="how-it-works-heading"
          className="font-display text-xl font-semibold text-text"
        >
          {tHome('howTitle')}
        </h2>
        <ol className="mt-4 max-w-3xl space-y-3 text-base leading-relaxed text-text">
          <li>
            <span className="mr-2 font-mono text-sm font-semibold text-primary">
              {appLocale === 'ne' ? '१.' : '1.'}
            </span>
            {tHome('step1Body')}
          </li>
          <li>
            <span className="mr-2 font-mono text-sm font-semibold text-primary">
              {appLocale === 'ne' ? '२.' : '2.'}
            </span>
            {tHome('step2Body')}
          </li>
          <li>
            <span className="mr-2 font-mono text-sm font-semibold text-primary">
              {appLocale === 'ne' ? '३.' : '3.'}
            </span>
            {tHome('step3Body')}
          </li>
        </ol>
      </section>

      {/* Four products as a dense ruled price list */}
      <section
        aria-labelledby="featured-products-heading"
        className="border-t border-border pt-8"
      >
        <div className="flex items-baseline justify-between gap-2 pb-3">
          <h2
            id="featured-products-heading"
            className="font-display text-xl font-semibold text-text"
          >
            {tHome('featuredTitle')}
          </h2>
          <Link
            href="/marketplace"
            className="text-sm font-medium text-primary underline underline-offset-4 hover:text-primary-hover"
          >
            {tHome('viewAllProducts')}
          </Link>
        </div>

        {!listedProducts || listedProducts.length === 0 ? (
          <p className="border-t border-border py-4 text-sm text-text-muted">
            {tHome('featuredEmpty')}
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {listedProducts.map((product) => {
              const price = computeSellingPrice(
                product.price,
                product.discountPercent,
              );
              return (
                <li key={product.id}>
                  <Link
                    href={`/marketplace/${product.id}`}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 py-3 transition-transform duration-150 hover:translate-x-[2px]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text group-hover:text-primary group-hover:underline underline-offset-4 sm:text-base">
                        {product.title}
                      </p>
                      <p className="text-xs text-text-muted">
                        {product.category.name} · {product.vendorProfile.businessName}
                      </p>
                    </div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-text sm:text-base">
                      {formatMoney(price, appLocale)}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Categories as a plain text list with real counts */}
      <section aria-labelledby="categories-heading" className="border-t border-border pt-8">
        <h2
          id="categories-heading"
          className="font-display text-xl font-semibold text-text"
        >
          {tHome('categoriesTitle')}
        </h2>
        {!categories || categories.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">{tHome('categoriesEmpty')}</p>
        ) : (
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {categories.map((cat) => (
              <li key={cat.id}>
                <Link
                  href={`/marketplace?categorySlug=${encodeURIComponent(cat.slug)}`}
                  className="text-text underline-offset-4 hover:text-primary hover:underline"
                >
                  {cat.name}{' '}
                  <span className="font-mono text-xs tabular-nums text-text-muted">
                    ({formatLocaleNumber(categoryCounts.get(cat.id) ?? 0, appLocale)})
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
