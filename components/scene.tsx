import { Logo } from '@/components/logo';
import { SiteFooter } from '@/components/site-footer';
import { Wordmark } from '@/components/wordmark';

import house from './house.svg';

/**
 * The screens before someone is in: the family's house at night. On a phone,
 * what to do stands in the ground below the house; on a wide screen, beside it
 * in the sky.
 */
export function Scene({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="scene dark relative flex min-h-dvh flex-col bg-sidebar text-foreground tablet:landscape:grid tablet:landscape:grid-cols-2 tablet:landscape:grid-rows-[1fr_9dvh] lg:landscape:grid-cols-[7fr_5fr]">
      <header className="absolute top-[calc(1rem+env(safe-area-inset-top))] left-[calc(1.25rem+env(safe-area-inset-left))] flex items-center gap-2 lg:top-8 lg:left-10">
        <Logo className="-mx-1.5 size-10" />
        <Wordmark className="text-2xl" />
      </header>
      <div className="relative mt-14 min-h-32 flex-1 tablet:mt-20 tablet:landscape:mt-12 tablet:landscape:ml-[env(safe-area-inset-left)] lg:landscape:mt-20 lg:landscape:ml-8">
        {/* eslint-disable-next-line @next/next/no-img-element -- a drawing has nothing to optimise */}
        <img src={house.src} alt="" fetchPriority="high" className="absolute size-full object-contain object-bottom" />
      </div>
      <main className="flex flex-col gap-5 bg-(--ground) px-6 pt-6 pb-4 *:mx-auto *:w-full *:max-w-md tablet:py-10 tablet:landscape:mx-auto tablet:landscape:max-w-lg tablet:landscape:self-center tablet:landscape:bg-transparent tablet:landscape:py-6 tablet:landscape:pr-[calc(1.5rem+env(safe-area-inset-right))]">
        <h1 className="font-display text-[clamp(1.75rem,1.1rem+2.1vw,3.25rem)] leading-[1.08] font-bold tracking-[-0.025em] break-words text-balance">
          {title}
        </h1>
        {children}
      </main>
      <div className="bg-(--ground) px-6 pb-[max(0.5rem,env(safe-area-inset-bottom))] tablet:landscape:col-span-2 tablet:landscape:flex tablet:landscape:items-center lg:landscape:px-10">
        <SiteFooter onlyContact className="justify-center tablet:landscape:w-full tablet:landscape:justify-between" />
      </div>
    </div>
  );
}
