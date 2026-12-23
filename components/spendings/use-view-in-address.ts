'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic, useRef, useTransition } from 'react';

import { changeView, type SpendingsView, viewHref } from '@/lib/spendings-view';

type Change = Partial<SpendingsView>;

export interface ViewControls {
  /** The view as chosen, also while its spendings are still loading. */
  shown: SpendingsView;
  /** Changes the view at once. */
  show: (change: Change) => void;
  /** Changes it once the typing pauses, so that not every key asks the server. */
  type: (change: Change) => void;
  /** Ends that wait: the field was left, or Enter was pressed. */
  finishTyping: () => void;
}

const TYPING_PAUSE_MS = 300;

/** Keeps a view in the page's address. The server reads it there and sends the spendings. */
export function useViewInAddress(view: SpendingsView): ViewControls & { isLoading: boolean } {
  const router = useRouter();
  const [isLoading, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(view);
  // Refs, because a change can come before the last one has rendered.
  const latest = useRef(view);
  const typed = useRef<Change>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    latest.current = shown;
  }, [shown]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function show(change: Change) {
    clearTimeout(timer.current);
    const next = changeView(latest.current, { ...typed.current, ...change });
    typed.current = {};
    if (viewHref(next) === viewHref(latest.current)) return;
    latest.current = next;
    startTransition(() => {
      setShown(next);
      // Going to another page is a step to come back from; narrowing the view isn't.
      if (change.page) router.push(viewHref(next));
      else router.replace(viewHref(next), { scroll: false });
    });
  }

  const finishTyping = () => show({});

  function type(change: Change) {
    typed.current = { ...typed.current, ...change };
    clearTimeout(timer.current);
    timer.current = setTimeout(finishTyping, TYPING_PAUSE_MS);
  }

  return { shown, isLoading, show, type, finishTyping };
}
