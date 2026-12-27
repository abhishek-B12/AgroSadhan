import { Skeleton } from '@/components/ui/skeleton';
import { ProductCardSkeleton } from '@/components/ui/skeleton-presets';

export default function MarketplaceLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="space-y-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>

      <Skeleton className="h-12 w-full rounded-md" />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[276px_minmax(0,1fr)]">
        <Skeleton className="h-12 w-full rounded-md md:h-[340px] md:rounded-lg" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, idx) => (
            <ProductCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </div>
  );
}
