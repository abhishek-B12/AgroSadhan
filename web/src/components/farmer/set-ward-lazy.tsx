'use client';

import dynamic from 'next/dynamic';

export const SetWardLazy = dynamic(
  () => import('./set-ward-form').then((mod) => mod.SetWardForm),
  { ssr: false },
);
