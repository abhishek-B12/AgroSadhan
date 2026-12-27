import fs from 'node:fs';
import path from 'node:path';

interface LocaleFontHrefs {
  en: string[];
  ne: string[];
}

let cachedHrefs: LocaleFontHrefs | null | undefined;

function extractFontUrl(css: string, pattern: RegExp): string | null {
  const match = css.match(pattern);
  return match?.[1] ? match[1].replace(/^["']|["']$/g, '') : null;
}

const FRAUNCES_LATIN_RE =
  /@font-face\{[^}]*font-family:Fraunces[^}]*src:url\(([^)]+\.woff2)\)[^}]*unicode-range:u\+00\?\?/i;
const PUBLIC_SANS_LATIN_RE =
  /@font-face\{[^}]*font-family:Public Sans[^}]*src:url\(([^)]+\.woff2)\)[^}]*unicode-range:u\+00\?\?/i;
const SURA_DEVANAGARI_RE =
  /@font-face\{[^}]*font-family:Sura[^}]*src:url\(([^)]+\.woff2)\)[^}]*unicode-range:u\+0900/i;

/**
 * Resolves built font asset URLs so English routes preload Fraunces and Public
 * Sans and Nepali routes preload only Sura Devanagari for sub-700ms LCP.
 */
export function getLocaleFontPreloadHrefs(locale: string): string[] {
  if (process.env.NODE_ENV !== 'production') {
    return [];
  }
  if (cachedHrefs === undefined) {
    try {
      const cssDir = path.join(process.cwd(), '.next', 'static', 'css');
      if (fs.existsSync(cssDir)) {
        const files = fs.readdirSync(cssDir).filter((n) => n.endsWith('.css'));
        let frauncesUrl: string | null = null;
        let publicSansUrl: string | null = null;
        let suraUrl: string | null = null;

        for (const file of files) {
          const css = fs.readFileSync(path.join(cssDir, file), 'utf8');
          frauncesUrl ??= extractFontUrl(css, FRAUNCES_LATIN_RE);
          publicSansUrl ??= extractFontUrl(css, PUBLIC_SANS_LATIN_RE);
          suraUrl ??= extractFontUrl(css, SURA_DEVANAGARI_RE);
        }

        cachedHrefs = {
          en: [frauncesUrl, publicSansUrl].filter((x): x is string => Boolean(x)),
          ne: suraUrl ? [suraUrl] : [],
        };
      } else {
        cachedHrefs = null;
      }
    } catch {
      cachedHrefs = null;
    }
  }

  if (!cachedHrefs) return [];
  return locale === 'ne' ? cachedHrefs.ne : cachedHrefs.en;
}
