import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { LegalPage, LegalSection } from '@/components/legal-page';
import { getOperator } from '@/lib/operator';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  const operator = getOperator();
  if (!operator) notFound();
  const email = <a href={`mailto:${operator.email}`}>{operator.email}</a>;

  return (
    <LegalPage
      title="Terms of use"
      changed="2026-12-23"
      inShort={[
        'Spencer is free. It shows where your money goes, but it doesn’t give financial advice.',
        'What you enter stays yours. Everyone in your household can see and change it.',
        'You can download your data or delete your account whenever you like.',
      ]}
    >
      <LegalSection title="Who runs Spencer">
        <p>
          Spencer is run by {operator.name}
          {operator.address && `, ${operator.address}`} (“we” on this page). You can write to {email}. These terms are the agreement
          between you and us. You accept them when you sign in.
        </p>
      </LegalSection>

      <LegalSection title="What Spencer is">
        <p>
          Spencer keeps track of what a household spends, what comes in, and how that compares with the budget you set. You enter
          everything yourself, and Spencer isn’t connected to your bank. It doesn’t give financial, tax or legal advice, so don’t rely on
          it alone for important decisions.
        </p>
      </LegalSection>

      <LegalSection title="Who can use it">
        <p>
          You need a Google account, and you have to be at least 16. If you’re under 18, ask a parent or guardian first. Keep your Google
          account safe: whoever can sign in with it can see your household.
        </p>
      </LegalSection>

      <LegalSection title="Your household">
        <ul>
          <li>Everyone in a household sees all of its spendings, income and budget, and can change or delete them.</li>
          <li>Its owner can invite and remove people, change its settings, and make someone else the owner.</li>
          <li>
            If you leave, are removed or delete your account, what you recorded stays in the household under “Former member”. If you’re
            the only one in it, deleting your account deletes the household too.
          </li>
          <li>Only invite people you trust with your family’s finances.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What you enter">
        <p>
          What you enter stays yours. We store and use it only to run Spencer for you, as the <Link href="/privacy">Privacy notice</Link>{' '}
          explains. Enter only what you’re allowed to share, and keep passwords, card numbers and health details out of your notes.
        </p>
      </LegalSection>

      <LegalSection title="Reports">
        <p>
          Reports are written by an AI, which can get things wrong. Check important figures against your spendings. To write a report,
          your question and the data it needs go to Anthropic, the company behind the AI. There’s a limit on how many reports can be made.
        </p>
      </LegalSection>

      <LegalSection title="Fair use">
        <p>Please don’t:</p>
        <ul>
          <li>try to reach another household’s data, or get around Spencer’s limits or protections</li>
          <li>flood Spencer with requests or entries that slow it down for others</li>
          <li>use it for anything illegal</li>
        </ul>
        <p>If you find a security problem, please tell us at {email} before you tell anyone else.</p>
      </LegalSection>

      <LegalSection title="What it costs">
        <p>
          Spencer is free. If we ever charge for a part of it, we’ll tell you the price first, and you’ll only pay if you agree to it.
        </p>
      </LegalSection>

      <LegalSection title="If something doesn’t work">
        <p>
          We look after Spencer carefully, but we can’t promise that it always works or that nothing is ever lost. Download your data now
          and then if it matters to you. If we close Spencer for good, we’ll tell you at least 30 days before, so that you can download
          everything.
        </p>
      </LegalSection>

      <LegalSection title="Ending it">
        <p>
          You can stop at any time by deleting your account under Account. We can close an account or a household that breaks these terms.
          Unless it’s serious, we’ll warn you first and leave you time to download your data.
        </p>
      </LegalSection>

      <LegalSection title="What we’re liable for">
        <p>
          We’re liable without limit for harm we cause on purpose or through gross negligence, for injury to life, body or health, and
          wherever the law says we must be. If we’re only slightly careless, we’re liable just for breaking a duty that this agreement
          depends on, and only for the damage that could be expected. We’re not liable for anything beyond that.
        </p>
      </LegalSection>

      <LegalSection title="Changes to these terms">
        <p>
          If we change these terms, we’ll tell you at least 30 days before, and say what changes. If a change matters for your rights or
          duties, it only applies to you once you’ve agreed to it.
        </p>
      </LegalSection>

      <LegalSection title="Which law applies">
        <p>
          The law of the country we’re based in applies. If you use Spencer as a private person, you also keep the rights that the law
          of the country you live in gives you. If one part of these terms turns out not to be valid, the rest still is.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
