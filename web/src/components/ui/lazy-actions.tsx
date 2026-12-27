'use client';

import dynamic from 'next/dynamic';
import type { HoldButtonProps } from './hold-button';
import type { UndoToastProps } from './undo-toast';

export const LazyHoldButton = dynamic<HoldButtonProps>(
  () => import('./hold-button').then((mod) => mod.HoldButton),
  { ssr: false },
);

export const LazyUndoToast = dynamic<UndoToastProps>(
  () => import('./undo-toast').then((mod) => mod.UndoToast),
  { ssr: false },
);
