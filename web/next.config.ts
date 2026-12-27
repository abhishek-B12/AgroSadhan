import path from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  experimental: {
    inlineCss: true,
  },
  turbopack: {
    root: path.resolve(process.cwd()),
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  webpack(config, { isServer }) {
    if (!isServer) {
      for (const rule of config.module?.rules ?? []) {
        if (!rule || typeof rule !== 'object' || !Array.isArray(rule.oneOf)) {
          continue;
        }
        for (const subRule of rule.oneOf) {
          if (!subRule || typeof subRule !== 'object' || !Array.isArray(subRule.use)) {
            continue;
          }
          const hasPostcss = subRule.use.some(
            (entry: unknown) =>
              typeof entry === 'object' &&
              entry !== null &&
              'loader' in entry &&
              typeof (entry as { loader?: unknown }).loader === 'string' &&
              (entry as { loader: string }).loader.includes('postcss-loader'),
          );
          if (hasPostcss) {
            subRule.use.push({ loader: '@tailwindcss/turbopack' });
          }
        }
      }
    }
    return config;
  },
};

export default withNextIntl(nextConfig);
