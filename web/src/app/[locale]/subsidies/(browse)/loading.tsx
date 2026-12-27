import { Skeleton } from '@/components/ui/skeleton';
import { SchemeCardSkeleton } from '@/components/ui/skeleton-presets';

export default function SubsidiesLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="space-y-2">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <Skeleton className="h-28 w-full rounded-lg" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, idx) => (
          <SchemeCardSkeleton key={idx} />
        ))}
      </div>
    </div>
  );
}
