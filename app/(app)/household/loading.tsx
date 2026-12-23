import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="flex flex-col gap-8 px-4 pb-6 pt-4">
      <Skeleton className="h-7 w-48 tablet:h-8" />
      <div className="flex flex-col gap-8 md:grid md:grid-cols-2 md:items-start lg:gap-x-12">
        {Array.from({ length: 2 }).map((_, column) => (
          <div key={column} className="flex min-w-0 flex-col gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
