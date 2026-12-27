export const PRODUCT_IMAGE_URL_PATTERN =
  /^\/api\/v1\/products\/images\/([a-f0-9]{32}\.(?:jpg|png|webp))$/;

/**
 * Rewrites a stored API image path to the Next.js proxy path only when it matches
 * the exact UUID-hex pattern produced by ProductImagesService; returns null otherwise.
 */
export function productImageSrc(
  imageUrl: string | null | undefined,
): string | null {
  if (typeof imageUrl !== 'string') {
    return null;
  }
  const match = PRODUCT_IMAGE_URL_PATTERN.exec(imageUrl);
  if (!match?.[1]) {
    return null;
  }
  return `/api/proxy/products/images/${match[1]}`;
}
