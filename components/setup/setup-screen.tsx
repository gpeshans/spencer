import Link from 'next/link';

import { SetupCoins } from '@/components/setup/setup-coins';
import { SplitScreen } from '@/components/split-screen';
import { buttonVariants } from '@/components/ui/button';
import { Wordmark } from '@/components/wordmark';
import { COINS } from '@/lib/brand';
import { cn } from '@/lib/utils';

/** One coin of the logo each. */
const STEPS = COINS.length;

/** The frame of the setup: a step of it, or its end. */
export function SetupScreen({
  step,
  title,
  intro,
  back,
  skip,
  children,
}: {
  step: number;
  title: string;
  intro: string;
  /** The pages before and after this one. */
  back?: string;
  skip?: string;
  children: React.ReactNode;
}) {
  return (
    <SplitScreen
      // Every step starts at the same height: where the longest one is in the middle.
      className="lg:pt-[max(3rem,calc(50dvh-21rem))]"
      panel={
        <>
          <Wordmark className="text-3xl text-white" />
          <SetupCoins isBare step={step} className="m-auto w-full max-w-lg" />
        </>
      }
    >
      <div className="flex items-center gap-3">
        <SetupCoins step={step} className="size-14 lg:hidden" />
        <div>
          <Wordmark className="block text-xl leading-tight lg:hidden" />
          {step <= STEPS && (
            <p className="text-sm text-muted-foreground">
              Step {step} of {STEPS}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        <p className="text-sm text-pretty text-muted-foreground">{intro}</p>
      </div>
      {children}
      {(back || skip) && (
        <div className="-mt-3 flex justify-between gap-3">
          {back && (
            <Link href={back} className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), '-ml-2.5 text-muted-foreground')}>
              Back
            </Link>
          )}
          {skip && (
            <Link href={skip} className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), '-mr-2.5 ml-auto text-muted-foreground')}>
              Skip for now
            </Link>
          )}
        </div>
      )}
    </SplitScreen>
  );
}
