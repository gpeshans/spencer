import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-6">
      <Skeleton className="h-7 w-32 tablet:h-8" />
      <div className="flex flex-col gap-5">
        <Skeleton className="h-10 w-full pointer-coarse:h-11" />
        <Skeleton className="h-9 w-52" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
