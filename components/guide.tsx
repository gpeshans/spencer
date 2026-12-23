'use client';

import { Popover } from '@base-ui/react/popover';
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { Coin } from '@/components/coin';
import { Button } from '@/components/ui/button';
import { useHasSidebar } from '@/components/use-is-wide';
import { BRAND_COLORS, type CoinShape } from '@/lib/brand';
import { type Box, boxAround, GUIDE_SEEN, type GuideStep, type GuideTarget, isInside, PHONE_STEPS, SIDEBAR_STEPS } from '@/lib/guide';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

/** How long a new person sees the page itself before the guide opens, in milliseconds. */
const FIRST_LOOK = 700;

const OpenGuide = createContext(() => {});

/** Opens the guide again, for someone who has seen it. */
export function useOpenGuide(): () => void {
  return useContext(OpenGuide);
}

/**
 * Shows people around: it lights up one part of the navigation after another,
 * and a coin says what it's for. It opens by itself the first time someone is in
 * the app, and from the profile menu after that.
 */
export function GuideProvider({ isNew, children }: { isNew: boolean; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);

  useEffect(() => {
    if (!isNew) return;
    const timer = setInterval(() => {
      // The installed app starts behind a picture (`Splash`).
      if (document.documentElement.dataset.splash) return;
      clearInterval(timer);
      open();
    }, FIRST_LOOK);
    return () => clearInterval(timer);
  }, [isNew, open]);

  function close() {
    setIsOpen(false);
    // If this doesn't get through, they see the guide once more.
    if (isNew) void createClient().auth.updateUser({ data: { [GUIDE_SEEN]: true } });
  }

  return (
    <OpenGuide value={open}>
      {children}
      <Guide isOpen={isOpen} onClose={close} />
    </OpenGuide>
  );
}

const START = { step: 0, isGliding: false };

function Guide({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const steps = useHasSidebar() ? SIDEBAR_STEPS : PHONE_STEPS;
  // Nothing glides until there is somewhere to glide from.
  const [{ step: reached, isGliding }, setProgress] = useState(START);
  // A phone that is turned on its side has the sidebar's steps, and the other way round.
  const step = Math.min(reached, steps.length - 1);

  function go(to: number) {
    if (to >= steps.length) onClose();
    else setProgress({ step: to, isGliding: true });
  }

  return (
    <Popover.Root
      open={isOpen}
      modal
      onOpenChange={(_, { reason, event }) => {
        if (reason !== 'outside-press') onClose();
        // A stray tap changes nothing. One on what is lit up goes on.
        else if ('clientX' in event && isLit(steps[step].target, event)) go(step + 1);
      }}
      onOpenChangeComplete={(open) => !open && setProgress(START)}
    >
      <Popover.Portal className="relative z-[80]">
        <Stop steps={steps} step={step} isGliding={isGliding} onGo={go} />
      </Popover.Portal>
    </Popover.Root>
  );
}

/** The coin that does the talking: it stands where other apps have an arrow, and looks the way the arrow would point. */
const COIN: CoinShape = { x: 50, y: 50, r: 50, fill: BRAND_COLORS.sun, eyes: { x: 50, y: 50, r: 6.5, dx: 13 } };

const ON_GREEN = 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:border-transparent focus-visible:ring-sidebar-ring dark:hover:bg-sidebar-accent';

/** One stop of the guide. Only in the page while the guide is open. */
function Stop({
  steps,
  step,
  isGliding,
  onGo,
}: {
  steps: readonly GuideStep[];
  step: number;
  isGliding: boolean;
  onGo: (step: number) => void;
}) {
  const { target, title, text } = steps[step];
  const spot = useSpot(target);
  const anchor = useMemo(() => spot && { getBoundingClientRect: () => DOMRect.fromRect(spot) }, [spot]);
  const card = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const isLast = step === steps.length - 1;

  // The sidebar scrolls on a low screen. The first one last, in case there isn't room for all.
  useEffect(() => {
    for (const element of elementsOf(target).reverse()) element.scrollIntoView({ block: 'nearest' });
  }, [target]);

  function go(to: number) {
    // The first step has no Back and the last one no Skip: they would take the focus with them.
    if (to === 0 || to === steps.length - 1) nextButton.current?.focus();
    onGo(to);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowRight' && !isLast) go(step + 1);
    if (event.key === 'ArrowLeft' && step > 0) go(step - 1);
  }

  if (!spot) return null;
  const { x, y, width, height, radius } = spot;

  return (
    <>
      {/* The hole in the dark: everything around it is its shadow. */}
      <Popover.Backdrop
        style={{ left: x, top: y, width, height, borderRadius: radius }}
        className={cn(
          'fixed shadow-[0_0_0_200vmax_rgb(0_0_0/0.6)] outline-3 outline-sidebar-primary',
          'transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0',
          isGliding && 'transition-[left,top,width,height,opacity] duration-300 ease-out motion-reduce:transition-none',
        )}
      />
      <Popover.Positioner
        anchor={anchor}
        positionMethod="fixed"
        // Below the header, or above the bottom bar if there's no room below.
        side={steps === SIDEBAR_STEPS ? 'right' : 'bottom'}
        sideOffset={36}
        collisionPadding={12}
        arrowPadding={12}
        className={cn(isGliding && 'transition-transform duration-300 ease-out motion-reduce:transition-none')}
      >
        <Popover.Popup
          ref={card}
          // A touchscreen has no use for the ring that a focused button would have from the start.
          initialFocus={() => (window.matchMedia('(pointer: coarse)').matches ? card.current : nextButton.current)}
          onKeyDown={onKeyDown}
          className={cn(
            'w-80 max-w-(--available-width) origin-(--transform-origin) rounded-2xl border border-sidebar-border bg-sidebar p-5 text-sidebar-foreground shadow-2xl outline-none',
            'transition-[scale,opacity] duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none',
          )}
        >
          <Popover.Arrow
            className={cn(
              'group/coin size-10 data-[side=bottom]:-top-7 data-[side=left]:-right-7 data-[side=right]:-left-7 data-[side=top]:-bottom-7',
              isGliding && 'transition-[left,top] duration-300 ease-out motion-reduce:transition-none',
            )}
          >
            <svg viewBox="0 0 100 100">
              <Coin
                coin={COIN}
                eyesClassName={cn(
                  'coin-eyes group-data-[side=bottom]/coin:-translate-y-[16px] group-data-[side=left]/coin:translate-x-[18px]',
                  'group-data-[side=right]/coin:-translate-x-[18px] group-data-[side=top]/coin:translate-y-[16px]',
                )}
              />
            </svg>
          </Popover.Arrow>

          <div aria-live="polite">
            <Popover.Title className="text-base font-semibold text-balance text-white">{title}</Popover.Title>
            <Popover.Description className="mt-1 text-sm text-pretty">{text}</Popover.Description>
          </div>
          <div className="mt-4 -mb-1 flex items-center gap-1">
            <span className="mr-auto text-xs tabular-nums">
              {step + 1} of {steps.length}
            </span>
            {/* Out of sight on the last step, which has nothing left to skip. The card has to have one to keep the focus in it. */}
            <Popover.Close render={<Button variant="ghost" size="lg" className={cn(ON_GREEN, isLast && 'invisible')} />}>Skip</Popover.Close>
            {step > 0 && (
              <Button variant="ghost" size="lg" className={ON_GREEN} onClick={() => go(step - 1)}>
                Back
              </Button>
            )}
            <Button
              ref={nextButton}
              size="lg"
              className="bg-sidebar-primary px-4 text-sidebar-primary-foreground hover:bg-sidebar-primary/90 focus-visible:border-transparent focus-visible:ring-sidebar-ring"
              onClick={() => go(step + 1)}
            >
              {isLast ? 'Done' : 'Next'}
            </Button>
          </div>
        </Popover.Popup>
      </Popover.Positioner>
    </>
  );
}

/** Around what a step lights up, in pixels. */
const ROOM = 5;

type Spot = Box & { radius: number };

/** What the step lights up, wherever it is at the moment. */
function useSpot(target: GuideTarget): Spot | null {
  // As text, which stays the same while the place does.
  const found = useSyncExternalStore(
    watchLayout,
    () => JSON.stringify(findSpot(target)),
    () => 'null',
  );
  return useMemo(() => JSON.parse(found) as Spot | null, [found]);
}

function watchLayout(onChange: () => void) {
  window.addEventListener('resize', onChange);
  window.addEventListener('scroll', onChange, true);
  return () => {
    window.removeEventListener('resize', onChange);
    window.removeEventListener('scroll', onChange, true);
  };
}

/** The sidebar and the bottom bar are both in the page, one of them hidden. */
function elementsOf(target: GuideTarget): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`[data-guide="${target}"]`)].filter((element) => element.getClientRects().length > 0);
}

function findSpot(target: GuideTarget): Spot | null {
  const elements = elementsOf(target);
  const box = boxAround(
    elements.map((element) => element.getBoundingClientRect()),
    ROOM,
  );
  return box && { ...box, radius: Math.max(parseFloat(getComputedStyle(elements[0]).borderTopLeftRadius), 8) + ROOM };
}

function isLit(target: GuideTarget, { clientX, clientY }: { clientX: number; clientY: number }): boolean {
  const spot = findSpot(target);
  return spot !== null && isInside(spot, { x: clientX, y: clientY });
}
