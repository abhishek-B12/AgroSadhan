import { Skeleton } from '@/components/ui/skeleton';

export default function ClaimVoucherLoading() {
  return (
    <div
      aria-busy="true"
      className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6"
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-12 w-36" />
        <Skeleton className="h-12 w-36" />
      </div>
      <div className="ag-ticket space-y-5 p-6">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}
