import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="flex max-w-xl flex-col gap-8 px-4 pt-4 pb-6">
      <Skeleton className="h-7 w-32 tablet:h-8" />
      <Skeleton className="h-12 w-56" />
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-11 w-full tablet:w-64" />
        </div>
      ))}
    </div>
  );
}
