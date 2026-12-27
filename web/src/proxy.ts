import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookieName } from './lib/env';
import { routing } from './i18n/routing';

const intlMiddleware = createMiddleware(routing);

const PROTECTED_PREFIXES = [
  '/farmer',
  '/vendor',
  '/officer',
  '/admin',
  '/account',
] as const;

type SupportedLocale = (typeof routing.locales)[number];

function extractLocaleAndPath(request: NextRequest): {
  locale: SupportedLocale;
  pathWithoutLocale: string;
} {
  const { pathname } = request.nextUrl;

  for (const candidate of routing.locales) {
    if (pathname === `/${candidate}`) {
      return { locale: candidate, pathWithoutLocale: '/' };
    }
    if (pathname.startsWith(`/${candidate}/`)) {
      return {
        locale: candidate,
        pathWithoutLocale: pathname.slice(candidate.length + 1),
      };
    }
  }

  const cookieLocale = request.cookies.get('NEXT_LOCALE')?.value;
  if (cookieLocale === 'en' || cookieLocale === 'ne') {
    return { locale: cookieLocale, pathWithoutLocale: pathname };
  }

  const acceptLang =
    request.headers.get('accept-language')?.toLowerCase() ?? '';
  if (acceptLang.startsWith('ne') || acceptLang.includes(',ne')) {
    return { locale: 'ne', pathWithoutLocale: pathname };
  }

  return { locale: routing.defaultLocale, pathWithoutLocale: pathname };
}

function isProtectedPath(pathWithoutLocale: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) =>
      pathWithoutLocale === prefix ||
      pathWithoutLocale.startsWith(`${prefix}/`),
  );
}

export function proxy(request: NextRequest) {
  const { locale, pathWithoutLocale } = extractLocaleAndPath(request);
  if (
    process.env.NODE_ENV === 'production' &&
    (pathWithoutLocale === '/dev' ||
      pathWithoutLocale.startsWith('/dev/') ||
      pathWithoutLocale === '/styleguide' ||
      pathWithoutLocale.startsWith('/styleguide/'))
  ) {
    return NextResponse.rewrite(
      new URL(`/${locale}/__not_found__`, request.url),
      { status: 404 },
    );
  }

  const hasSessionCookie = Boolean(
    request.cookies.get(getSessionCookieName())?.value,
  );

  if (isProtectedPath(pathWithoutLocale) && !hasSessionCookie) {
    const targetNext = `/${locale}${pathWithoutLocale}${request.nextUrl.search}`;
    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set('next', targetNext);
    return NextResponse.redirect(loginUrl);
  }

  const response = intlMiddleware(request);
  if (
    !response.headers.get('location') &&
    (request.method === 'GET' || request.method === 'HEAD')
  ) {
    const existingOverride = response.headers.get(
      'x-middleware-override-headers',
    );
    const overrideHeaders = existingOverride
      ? existingOverride
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
    if (!overrideHeaders.includes('x-ag-next-path')) {
      overrideHeaders.push('x-ag-next-path');
    }
    response.headers.set(
      'x-middleware-override-headers',
      overrideHeaders.join(','),
    );
    response.headers.set(
      'x-middleware-request-x-ag-next-path',
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
  }

  return response;
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
