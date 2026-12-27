import { Skeleton } from '@/components/ui/skeleton';
import { ClaimRowSkeleton } from '@/components/ui/skeleton-presets';

export default function FarmerDocumentsLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="space-y-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-64 w-full rounded-lg" />
      <div className="space-y-3">
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
      </div>
    </div>
  );
}
