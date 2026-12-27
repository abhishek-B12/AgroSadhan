import { Skeleton } from '@/components/ui/skeleton';
import {
  ProductCardSkeleton,
  SchemeCardSkeleton,
} from '@/components/ui/skeleton-presets';

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }, (_, idx) => (
        <ProductCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function SchemesGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      aria-busy="true"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }, (_, idx) => (
        <SchemeCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6"
    >
      <Skeleton className="h-5 w-64" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="aspect-[4/3] w-full" />
        <div className="space-y-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    </div>
  );
}
