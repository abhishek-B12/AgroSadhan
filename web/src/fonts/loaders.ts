import { Fraunces, Public_Sans, Sura } from 'next/font/google';
import localFont from 'next/font/local';

// Preloads are emitted selectively per locale via getLocaleFontPreloadHrefs()
// so English never loads Devanagari serif and Nepali never blocks on Fraunces.
export const fraunces = Fraunces({
  subsets: ['latin'],
  weight: '600',
  preload: false,
  display: 'swap',
  variable: '--font-fraunces',
});

export const publicSans = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '600'],
  preload: true,
  display: 'swap',
  variable: '--font-public-sans',
});

export const sura = Sura({
  subsets: ['devanagari'],
  weight: '700',
  preload: false,
  display: 'swap',
  variable: '--font-sura',
});

// Self-hosted fontTools subset (Devanagari block + joiners, weight 400..600)
export const notoDevanagariLocal = localFont({
  src: './noto-sans-devanagari-400-600.woff2',
  weight: '400 600',
  display: 'swap',
  preload: false,
  variable: '--font-noto-devanagari',
});

// Tiny 2.1 KB subset for the "ने" / "नेपाली" language toggle on English pages
export const notoLangLabel = localFont({
  src: './noto-devanagari-lang-label.woff2',
  weight: '400 600',
  display: 'swap',
  preload: false,
  variable: '--font-noto-lang-label',
});
