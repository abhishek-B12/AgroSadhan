import { Skeleton } from '@/components/ui/skeleton';
import {
  ProductCardSkeleton,
  SchemeCardSkeleton,
} from '@/components/ui/skeleton-presets';

export default function HomeLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 sm:py-10"
    >
      <div className="space-y-4 rounded-lg border border-border bg-surface p-6 sm:p-10">
        <Skeleton className="h-6 w-40 rounded-full" />
        <Skeleton className="h-12 w-3/4 max-w-2xl" />
        <Skeleton className="h-5 w-2/3 max-w-xl" />
        <Skeleton className="h-12 w-full max-w-xl" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SchemeCardSkeleton />
        <SchemeCardSkeleton />
        <SchemeCardSkeleton />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ProductCardSkeleton />
        <ProductCardSkeleton />
        <ProductCardSkeleton />
        <ProductCardSkeleton />
        <ProductCardSkeleton />
        <ProductCardSkeleton />
      </div>
    </div>
  );
}
