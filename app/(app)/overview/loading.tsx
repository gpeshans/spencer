import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4">
      <Skeleton className="mx-auto my-2 h-7 w-44 tablet:mx-0" />
      <Skeleton className="h-25 w-full rounded-2xl" />
      <div className="flex flex-col gap-6 tablet:gap-8 wide:grid wide:grid-cols-2 wide:gap-x-12 xl:grid-cols-[2fr_3fr]">
        <div className="flex min-w-0 flex-col gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-13 w-full" />
          ))}
        </div>
        <div className="@container min-w-0">
          <div className="flex flex-col gap-6 @lg:flex-row @lg:items-center">
            <Skeleton className="mx-auto size-[220px] shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3 wide:col-span-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
