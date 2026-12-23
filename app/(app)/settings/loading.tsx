import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="flex flex-col gap-8 px-4 pb-6 pt-4">
      <Skeleton className="h-7 w-48 tablet:h-8" />
      <div className="flex flex-col gap-8 md:grid md:grid-cols-2 md:items-start lg:gap-x-12">
        <div className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-4 w-36" />
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
