import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { getCachedProduct } from '@/lib/catalog';
import { parsePositiveIntParam } from '@/lib/catalog-query';

export default async function ProductDetailLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string; id: string }>;
}) {
  const { id: rawId } = await params;
  const productId = parsePositiveIntParam(rawId);
  const product = productId
    ? await getCachedProduct(productId).catch(() => null)
    : null;

  if (!product) {
    notFound();
  }

  return children;
}
