import { Skeleton } from '@/components/ui/skeleton';
import {
  ClaimRowSkeleton,
  KpiCardSkeleton,
} from '@/components/ui/skeleton-presets';

export default function FarmerOverviewLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-9 w-56 max-w-full" />
          <Skeleton className="h-5 w-40 max-w-full" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-12 w-36" />
          <Skeleton className="h-12 w-40" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <KpiCardSkeleton className="h-[220px] lg:col-span-7" />
        <KpiCardSkeleton className="h-[220px] lg:col-span-5" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 space-y-3 rounded-lg border border-border bg-surface p-5 lg:col-span-5">
          <Skeleton className="h-6 w-52 max-w-full" />
          <ClaimRowSkeleton />
          <ClaimRowSkeleton />
        </div>
        <div className="min-w-0 space-y-3 rounded-lg border border-border bg-surface p-5 lg:col-span-7">
          <Skeleton className="h-6 w-48 max-w-full" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
          <ClaimRowSkeleton />
        </div>
      </div>
    </div>
  );
}
