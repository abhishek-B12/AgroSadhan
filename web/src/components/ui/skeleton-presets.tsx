import { cn } from '@/lib/cn';
import { Skeleton } from './skeleton';

export function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      data-testid="product-card-skeleton"
      aria-hidden="true"
      className={cn(
        'flex h-[340px] flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-sm',
        className,
      )}
    >
      <Skeleton className="h-[180px] w-full rounded-none" />
      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-2">
          <div className="flex justify-between gap-2">
            <Skeleton className="h-5 w-20 rounded-sm" />
            <Skeleton className="h-5 w-16 rounded-sm" />
          </div>
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="flex items-end justify-between border-t border-border pt-3">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>
    </div>
  );
}

export function SchemeCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      data-testid="scheme-card-skeleton"
      aria-hidden="true"
      className={cn(
        'flex h-[248px] flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-sm',
        className,
      )}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-24 rounded-sm" />
          <Skeleton className="h-5 w-16 rounded-sm" />
        </div>
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-2.5 w-full rounded-full" />
        <div className="flex justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>
    </div>
  );
}

export function ClaimRowSkeleton({ className }: { className?: string }) {
  return (
    <div
      data-testid="claim-row-skeleton"
      aria-hidden="true"
      className={cn(
        'flex h-[88px] w-full max-w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 sm:px-5',
        className,
      )}
    >
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-5 w-48 max-w-full" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <Skeleton className="h-9 w-24 shrink-0 rounded-md" />
    </div>
  );
}

export function KpiCardSkeleton({ className }: { className?: string }) {
  return (
    <div
      data-testid="kpi-card-skeleton"
      aria-hidden="true"
      className={cn(
        'flex h-[156px] min-w-0 flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-sm',
        className,
      )}
    >
      <div className="flex items-start justify-between">
        <Skeleton className="h-10 w-10 rounded-md" />
        <Skeleton className="h-6 w-14 rounded-sm" />
      </div>
      <div className="min-w-0 space-y-1.5">
        <Skeleton className="h-5 w-32 max-w-full" />
        <Skeleton className="h-3.5 w-44 max-w-full" />
      </div>
    </div>
  );
}
