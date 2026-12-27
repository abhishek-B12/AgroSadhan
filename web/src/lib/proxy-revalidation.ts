export type ProxyRevalidationScope =
  | 'products'
  | 'subsidies'
  | 'categories'
  | 'users';

export interface ProxyRevalidationPlan {
  scope: ProxyRevalidationScope;
  tags: string[];
  paths: string[];
}

export interface ProxyRevalidationInput {
  method: string;
  targetPath: string;
  hasSessionCookie: boolean;
  upstreamOk: boolean;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const PRODUCT_MUTATION_REGEX = /^(?:admin\/)?products(?:\/(\d+)(?:\/(?:image|flag|unflag))?)?$/;
const VENDOR_FLAGGED_CLEANUP_REGEX = /^admin\/vendors\/\d+\/flagged-products$/;
const CATEGORY_MUTATION_REGEX = /^admin\/categories(?:\/\d+)?$/;
const USER_MODERATION_REGEX = /^users\/\d+\/(?:ward|revoke-verification|verification)$/;
const VENDOR_PROFILE_MUTATION_REGEX = /^vendors\/profile$/;

/**
 * Computes Next.js cache tags and paths to revalidate after an authenticated,
 * successful mutating proxy request. Returns null for anonymous or failed requests.
 */
export function planProxyRevalidation(
  input: ProxyRevalidationInput,
): ProxyRevalidationPlan | null {
  const method = input.method.toUpperCase();
  if (
    !input.hasSessionCookie ||
    !input.upstreamOk ||
    !MUTATING_METHODS.has(method)
  ) {
    return null;
  }

  const normalizedPath = input.targetPath.replace(/^\/+|\/+$/g, '');

  if (normalizedPath === 'subsidies' || normalizedPath.startsWith('subsidies/')) {
    return {
      scope: 'subsidies',
      tags: ['schemes', 'products'],
      paths: [
        '/[locale]',
        '/[locale]/marketplace',
        '/[locale]/subsidies',
        '/[locale]/subsidies/[id]',
      ],
    };
  }

  if (CATEGORY_MUTATION_REGEX.test(normalizedPath)) {
    return {
      scope: 'categories',
      tags: ['categories', 'products', 'schemes'],
      paths: [
        '/[locale]',
        '/[locale]/marketplace',
        '/[locale]/subsidies',
        '/[locale]/admin/categories',
      ],
    };
  }

  if (
    USER_MODERATION_REGEX.test(normalizedPath) ||
    VENDOR_PROFILE_MUTATION_REGEX.test(normalizedPath)
  ) {
    return {
      scope: 'users',
      tags: ['products'],
      paths: [
        '/[locale]',
        '/[locale]/marketplace',
        '/[locale]/marketplace/[id]',
        '/[locale]/admin/users',
        '/[locale]/admin/vendors',
      ],
    };
  }

  const productMatch = PRODUCT_MUTATION_REGEX.exec(normalizedPath);
  if (productMatch || VENDOR_FLAGGED_CLEANUP_REGEX.test(normalizedPath)) {
    const productId = productMatch?.[1];
    return {
      scope: 'products',
      tags: productId ? ['products', `product-${productId}`] : ['products'],
      paths: ['/[locale]', '/[locale]/marketplace', '/[locale]/marketplace/[id]'],
    };
  }

  return null;
}
