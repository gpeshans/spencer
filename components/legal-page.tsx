import { CoinList } from '@/components/coin-list';
import { PageTitle } from '@/components/page-title';

/** The terms or the privacy notice: what matters most comes first, then the full text in `LegalSection`s. */
export function LegalPage({
  title,
  changed,
  inShort,
  children,
}: {
  title: string;
  /** The day the text last changed, as YYYY-MM-DD. */
  changed: string;
  inShort: readonly [string, string, string];
  children: React.ReactNode;
}) {
  return (
    <article className="flex flex-col gap-8 text-pretty wrap-anywhere">
      <header>
        <PageTitle className="text-[2rem] leading-tight tablet:text-[2.5rem]">{title}</PageTitle>
        <p className="mt-1 text-sm text-muted-foreground">
          Last changed on{' '}
          <time dateTime={changed}>{new Date(changed).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: 'UTC' })}</time>
        </p>
      </header>
      <section aria-labelledby="in-short" className="rounded-2xl bg-secondary p-5 text-secondary-foreground">
        <h2 id="in-short" className="mb-3 font-medium">
          In short
        </h2>
        <CoinList points={inShort} />
      </section>
      {children}
    </article>
  );
}

/** One part of the text. Plain paragraphs, lists and links inside it need no classes. */
export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_dd]:mb-3 [&_dd:last-child]:mb-0 [&_dt]:font-medium [&_li]:pl-1 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5 [&_ul]:marker:text-muted-foreground">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
