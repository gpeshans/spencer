import { Skeleton } from '@/components/ui/skeleton';

/** The Add page's outline, at "/" and "/add". */
export default function Loading() {
  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4 md:grid md:grid-cols-2 md:items-start lg:gap-12">
      <div className="@container flex min-w-0 flex-col gap-6">
        <Skeleton className="h-7 w-40 tablet:h-8" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-2 @xs:grid-cols-4 @md:grid-cols-5">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-11 w-full rounded-lg" />
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
      <div className="hidden min-w-0 flex-col gap-3 md:flex">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </div>
  );
}
