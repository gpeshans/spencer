import { cn } from '@/lib/utils';

/**
 * A screen people see before they are in the app: a panel in the logo's green
 * beside the content, where there's room for both.
 */
export function SplitScreen({
  panel,
  className,
  children,
}: {
  panel: React.ReactNode;
  /** Where the content stands beside the panel. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="lg:grid lg:grid-cols-[5fr_7fr]">
      <header className="sticky top-0 hidden h-dvh flex-col bg-sidebar p-10 lg:flex">{panel}</header>
      <main
        className={cn(
          'mx-auto flex min-h-dvh w-full max-w-md flex-col gap-7 px-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] tablet:pt-10',
          className,
        )}
      >
        {children}
      </main>
    </div>
  );
}
