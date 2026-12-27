import { Skeleton } from '@/components/ui/skeleton';
import { ClaimRowSkeleton } from '@/components/ui/skeleton-presets';

export default function NotificationsLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="space-y-2">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-12 w-36" />
      </div>
      <div className="space-y-3">
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
        <ClaimRowSkeleton />
      </div>
    </div>
  );
}
