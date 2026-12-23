'use client';

import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/**
 * A dialog anchored to the bottom of a phone's screen, where it slides up into
 * the thumb zone. On wide screens it's a centred dialog with a close button.
 * Base UI ships the primitive; this file is only the app's styling of it — the
 * same approach components/user-menu.tsx takes with Base UI's Menu.
 *
 * Positioning notes: the portal renders at the end of <body>, outside the
 * phone's `mx-auto max-w-md` column, so the viewport re-establishes it. z-[60]
 * clears the fixed bottom nav (z-50).
 */
const Sheet = Dialog.Root;
const SheetTrigger = Dialog.Trigger;
const SheetClose = Dialog.Close;

function SheetContent({ className, children, ...props }: ComponentProps<typeof Dialog.Popup>) {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop
        className={cn(
          'fixed inset-0 z-[60] bg-black/50',
          'transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0',
        )}
      />
      <Dialog.Viewport className="fixed inset-x-0 bottom-0 z-[60] mx-auto max-w-md tablet:inset-0 tablet:grid tablet:max-w-none tablet:place-items-center tablet:p-4">
        <Dialog.Popup
          className={cn(
            'flex max-h-[85dvh] flex-col overflow-y-auto overscroll-contain rounded-t-2xl border-t bg-background outline-none',
            // SheetActions bring their own bottom padding. A field that gets the focus stays clear of them.
            'has-data-[slot=sheet-actions]:pb-0 has-data-[slot=sheet-actions]:scroll-pb-24',
            'pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgb(0_0_0/0.12)]',
            'transition-[translate,scale,opacity] duration-200 ease-out data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full motion-reduce:transition-none',
            'tablet:relative tablet:max-h-full tablet:w-full tablet:max-w-lg tablet:rounded-2xl tablet:border tablet:pb-5 tablet:shadow-2xl',
            'tablet:data-[ending-style]:translate-y-0 tablet:data-[ending-style]:scale-95 tablet:data-[ending-style]:opacity-0',
            'tablet:data-[starting-style]:translate-y-0 tablet:data-[starting-style]:scale-95 tablet:data-[starting-style]:opacity-0',
            className,
            // After the caller's own padding, which is for the sheet.
            'tablet:px-5 tablet:pt-5',
          )}
          {...props}
        >
          {/* Grab handle: the conventional "this is a sheet, it dismisses downward" cue. */}
          <div
            aria-hidden
            className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-muted-foreground/25 tablet:hidden"
          />
          {children}
          {/* Last, so that opening focuses the first field and not this. */}
          <Dialog.Close
            aria-label="Close"
            className="absolute top-3 right-3 hidden size-9 items-center justify-center rounded-lg text-muted-foreground outline-none pointer-coarse:size-10 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 tablet:inline-flex"
          >
            <X className="size-4" />
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Viewport>
    </Dialog.Portal>
  );
}

function SheetTitle({ className, ...props }: ComponentProps<typeof Dialog.Title>) {
  return (
    <Dialog.Title
      className={cn('text-base font-semibold tracking-tight', className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: ComponentProps<typeof Dialog.Description>) {
  return <Dialog.Description className={cn('text-sm text-muted-foreground', className)} {...props} />;
}

/**
 * The buttons that end a sheet's form. On a short screen they stay in view while
 * the fields scroll away under them.
 */
function SheetActions({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-actions"
      className={cn(
        'sticky bottom-0 z-10 grid gap-2 bg-background pb-[calc(1rem+env(safe-area-inset-bottom))] tablet:pb-5',
        // Fields fade out just above, which shows that there is more to scroll to.
        'before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-linear-to-t before:from-background',
        className,
      )}
      {...props}
    />
  );
}

export { Sheet, SheetActions, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger };
