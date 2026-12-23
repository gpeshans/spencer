import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

import { PageTitle } from '@/components/page-title';
import { cn } from '@/lib/utils';

const STEP = 'rounded-full p-3';

/** The month or year on show, as the page's heading, with links to the ones around it. */
export function PeriodSwitcher({
  title,
  unit,
  previous,
  next,
}: {
  title: string;
  unit: 'month' | 'year';
  previous: string;
  /** Null for the current period: there is nothing after it yet. */
  next: string | null;
}) {
  return (
    <div className="flex items-center justify-between tablet:justify-start">
      <Link href={previous} aria-label={`Previous ${unit}`} className={cn(STEP, 'text-muted-foreground hover:bg-muted')}>
        <ChevronLeft className="size-5" />
      </Link>
      {/* Between the arrows on a phone, before them where it lines up with the page. */}
      <PageTitle className="text-lg tablet:order-first tablet:mr-3">{title}</PageTitle>
      {next ? (
        <Link href={next} aria-label={`Next ${unit}`} className={cn(STEP, 'text-muted-foreground hover:bg-muted')}>
          <ChevronRight className="size-5" />
        </Link>
      ) : (
        <span className={cn(STEP, 'text-muted-foreground/30')}>
          <ChevronRight className="size-5" />
        </span>
      )}
    </div>
  );
}
