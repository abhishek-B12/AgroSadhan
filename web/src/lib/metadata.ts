import type { Metadata } from 'next';

export function buildPageMetadata(opts: {
  locale: string;
  path: string;
  title: string;
  description: string;
}): Metadata {
  const activeLocale = opts.locale === 'ne' ? 'ne' : 'en';
  const normalizedPath =
    opts.path === '/'
      ? ''
      : opts.path.startsWith('/')
        ? opts.path
        : `/${opts.path}`;

  return {
    title: opts.title,
    description: opts.description,
    alternates: {
      canonical: `/${activeLocale}${normalizedPath}`,
      languages: {
        en: `/en${normalizedPath}`,
        ne: `/ne${normalizedPath}`,
      },
    },
  };
}
