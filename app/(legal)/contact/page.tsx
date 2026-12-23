import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PageTitle } from '@/components/page-title';
import { getOperator } from '@/lib/operator';

export const metadata: Metadata = { title: 'Contact' };

export default function ContactPage() {
  const operator = getOperator();
  if (!operator) notFound();

  return (
    <div className="flex flex-col gap-6 leading-relaxed text-pretty wrap-anywhere">
      <PageTitle className="text-[2rem] leading-tight tablet:text-[2.5rem]">Contact</PageTitle>
      <div>
        <p>Spencer is run by</p>
        <address className="not-italic">
          <span className="block font-medium">{operator.name}</span>
          {operator.address?.split(',').map((line) => (
            <span key={line} className="block">
              {line.trim()}
            </span>
          ))}
          <a href={`mailto:${operator.email}`} className="underline underline-offset-4">
            {operator.email}
          </a>
        </address>
      </div>
      <p className="text-sm text-muted-foreground">
        What happens to your data is in the{' '}
        <Link href="/privacy" className="underline underline-offset-4">
          Privacy notice
        </Link>
        .
      </p>
    </div>
  );
}
