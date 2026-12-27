import { Skeleton } from '@/components/ui/skeleton';
import { ClaimRowSkeleton } from '@/components/ui/skeleton-presets';

export default function ApplySchemeLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="space-y-2">
        <Skeleton className="h-10 w-36" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <Skeleton className="h-16 w-full rounded-lg" />
      <div className="space-y-2.5 rounded-lg border border-border bg-surface p-5">
        <Skeleton className="h-6 w-56" />
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
      </div>
      <Skeleton className="h-72 w-full rounded-lg" />
    </div>
  );
}
