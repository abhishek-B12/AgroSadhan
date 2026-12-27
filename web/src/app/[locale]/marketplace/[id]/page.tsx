import { ArrowRight, MapPin, Phone, Store } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCachedProduct, getSubsidyEstimates } from '@/lib/catalog';
import {
  computeSellingPrice,
  parsePositiveIntParam,
} from '@/lib/catalog-query';
import {
  formatLocaleNumber,
  formatMoney,
  normalizeDigits,
  type AppLocale,
} from '@/lib/formatters';
import { buildPageMetadata } from '@/lib/metadata';
import { getSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ProductBreadcrumb } from '@/components/catalog/product-breadcrumb';
import { ProductImage } from '@/components/catalog/product-image';
import { SubsidyPanel } from '@/components/catalog/subsidy-panel';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: rawId } = await params;
  const productId = parsePositiveIntParam(rawId);
  const tProduct = await getTranslations({
    locale,
    namespace: 'catalog.product',
  });
  const product = productId
    ? await getCachedProduct(productId).catch(() => null)
    : null;

  if (!product) {
    notFound();
  }

  return buildPageMetadata({
    locale,
    path: `/marketplace/${product.id}`,
    title: `${product.title} | AgroSadhan`,
    description:
      product.description.slice(0, 155) || tProduct('metaDescriptionFallback'),
  });
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id: rawId } = await params;
  const appLocale: AppLocale = locale === 'ne' ? 'ne' : 'en';
  const productId = parsePositiveIntParam(rawId);
  if (!productId) {
    notFound();
  }

  const [product, session, tProduct, tEst] = await Promise.all([
    getCachedProduct(productId),
    getSession(),
    getTranslations('catalog.product'),
    getTranslations('catalog.estimates'),
  ]);

  if (!product) {
    notFound();
  }

  const isGuest = !session;
  const isFarmer = session?.role === 'FARMER';
  const viewerWardId = isFarmer
    ? (session.wardId ?? session.ward?.id ?? undefined)
    : undefined;
  const viewerMunicipalityId = isFarmer
    ? (session.ward?.municipality?.id ?? session.municipality?.id ?? null)
    : null;

  const estimatesResult = await getSubsidyEstimates(
    product.id,
    viewerWardId,
  ).catch(() => null);
  const estimates = estimatesResult?.estimates ?? [];

  const preferredEstimate =
    estimates.find((e) => viewerMunicipalityId && e.municipalityId === viewerMunicipalityId) ??
    estimates[0] ??
    null;

  const thumbApplyHref =
    preferredEstimate && (isGuest || isFarmer)
      ? isGuest
        ? `/login?next=${encodeURIComponent(`/${appLocale}/farmer/apply/${preferredEstimate.schemeId}`)}`
        : `/farmer/apply/${preferredEstimate.schemeId}`
      : null;

  const hasDiscount = product.discountPercent > 0;
  const sellingPrice = computeSellingPrice(
    product.price,
    product.discountPercent,
  );
  const stockVariant =
    product.stockQuantity <= 0
      ? 'danger'
      : product.stockQuantity < 10
        ? 'warning'
        : 'success';
  const stockText =
    product.stockQuantity <= 0
      ? tProduct('stockOut')
      : product.stockQuantity < 10
        ? tProduct('stockLow', { count: product.stockQuantity })
        : tProduct('stockIn');

  const ward = product.vendorProfile.user.ward;
  const vendorLocation = ward
    ? tProduct('vendorWardFormat', {
        municipality: ward.municipality.name,
        ward: ward.wardNumber,
      })
    : product.vendorProfile.shopAddress;
  const cleanPhone = normalizeDigits(product.vendorProfile.user.phone.trim());

  return (
    <div
      className={`mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 ${thumbApplyHref ? 'pb-24 sm:pb-8' : ''}`}
    >
      <ProductBreadcrumb
        ariaLabel={tProduct('breadcrumbLabel')}
        homeLabel={tProduct('breadcrumbHome')}
        marketplaceLabel={tProduct('breadcrumbMarketplace')}
        categoryId={product.category.id}
        categoryName={product.category.name}
        productTitle={product.title}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-surface-2 shadow-sm">
            <ProductImage
              imageUrl={product.imageUrl}
              alt={tProduct('imageAlt', { title: product.title })}
              placeholderAlt={tProduct('placeholderAlt', {
                title: product.title,
              })}
              priority
              width={800}
              height={600}
            />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{product.category.name}</Badge>
              <Badge variant={stockVariant}>{stockText}</Badge>
              {hasDiscount ? (
                <Badge variant="warning">
                  {tProduct('discountBadge', {
                    percent: Number(product.discountPercent.toFixed(2)),
                  })}
                </Badge>
              ) : null}
            </div>

            <h1 className="font-display text-2xl font-bold leading-tight text-text sm:text-3xl">
              {product.title}
            </h1>

            <div className="rounded-lg border border-border bg-surface p-4 shadow-sm">
              <p className="text-xs font-medium text-text-muted">
                {tProduct('sellingPrice')}
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-3 tabular-nums">
                <span className="text-2xl font-bold text-primary sm:text-3xl">
                  {formatMoney(sellingPrice, appLocale)}
                </span>
                {hasDiscount ? (
                  <s className="text-base text-text-muted">
                    {formatMoney(product.price, appLocale)}
                  </s>
                ) : null}
                <span className="text-sm text-text-muted">
                  {tProduct('perUnit', { unit: product.unit.name })}
                </span>
              </div>
              {hasDiscount ? (
                <p className="mt-1 text-xs text-text-muted tabular-nums">
                  {tProduct('originalPrice')}:{' '}
                  {formatMoney(product.price, appLocale)} (
                  {formatLocaleNumber(product.discountPercent, appLocale)}%)
                </p>
              ) : null}
            </div>
          </div>

          <section aria-labelledby="product-desc-heading" className="space-y-2">
            <h2
              id="product-desc-heading"
              className="text-base font-bold text-text"
            >
              {tProduct('descriptionHeading')}
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-text-muted sm:text-base">
              {product.description}
            </p>
          </section>

          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="text-base font-bold text-text">
                {tProduct('vendorHeading')}
              </h2>
              <div className="space-y-2 text-sm">
                <p className="flex items-center gap-2 font-semibold text-text">
                  <Store
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>{product.vendorProfile.businessName}</span>
                </p>
                <p className="flex items-start gap-2 text-text-muted">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {product.vendorProfile.shopAddress} · {vendorLocation}
                  </span>
                </p>
                <a
                  href={`tel:${cleanPhone}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-border bg-surface-2 px-3.5 text-sm font-semibold text-primary hover:border-primary"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">{product.vendorProfile.user.phone}</span>
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <SubsidyPanel
        estimates={estimates}
        viewer={session}
        viewerMunicipalityId={viewerMunicipalityId}
        locale={appLocale}
      />

      {thumbApplyHref && preferredEstimate ? (
        <div
          data-print-hide
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 shadow-md sm:hidden"
        >
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-text-muted">
              {preferredEstimate.title}
            </p>
            <p className="text-sm font-bold tabular-nums text-primary">
              {tEst('thumbRateSummary', {
                percent: formatLocaleNumber(
                  preferredEstimate.subsidyPercentage,
                  appLocale,
                ),
              })}
            </p>
          </div>
          <Link
            href={thumbApplyHref}
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-contrast hover:bg-primary-hover"
          >
            <span>{tEst('applyButton')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
