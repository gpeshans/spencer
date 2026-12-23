import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="flex flex-col gap-6 px-4 pb-6 pt-4">
      <Skeleton className="mx-auto my-2 h-7 w-20 tablet:mx-0" />
      <Skeleton className="h-20 w-full rounded-2xl" />
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-12">
        <Skeleton className="aspect-[4/3] w-full rounded-xl tablet:aspect-auto tablet:h-72" />
        <div className="flex min-w-0 flex-col gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-13 w-full" />
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
        <Skeleton className="aspect-[4/3] w-full rounded-xl tablet:aspect-auto tablet:h-72" />
      </div>
    </div>
  );
}
