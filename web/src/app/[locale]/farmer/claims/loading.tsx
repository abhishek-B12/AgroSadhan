import { Skeleton } from '@/components/ui/skeleton';
import { ClaimRowSkeleton } from '@/components/ui/skeleton-presets';

export default function FarmerClaimsLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="space-y-2">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-12 w-full rounded-md" />
      <div className="space-y-3">
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
      </div>
    </div>
  );
}
