import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { LegalPage, LegalSection } from '@/components/legal-page';
import { getOperator } from '@/lib/operator';

export const metadata: Metadata = { title: 'Privacy notice' };

/** Describes Spencer's own hosting, by name and by country. `docs/self-hosting.md` tells others to change it. */
export default function PrivacyPage() {
  const operator = getOperator();
  if (!operator) notFound();
  const email = <a href={`mailto:${operator.email}`}>{operator.email}</a>;

  return (
    <LegalPage
      title="Privacy notice"
      changed="2026-12-23"
      inShort={[
        'No ads, no tracking, and your data is never sold.',
        'Everyone in your household sees what’s in it. Other households can’t.',
        'If you ask for a report, the data it needs goes to an AI company, which doesn’t train its AI on it.',
      ]}
    >
      <LegalSection title="Who is responsible">
        <p>
          {operator.name}
          {operator.address && `, ${operator.address}`} (“we” on this page) runs Spencer and is responsible for your data. For anything
          about it, write to {email}.
        </p>
      </LegalSection>

      <LegalSection title="What we store, and why">
        <dl>
          <dt>Your Google account</dt>
          <dd>
            Your name, email address, profile picture and account number, which Google sends when you sign in. They let you in and show
            your household who recorded what. Spencer can’t see your Gmail, Drive, contacts or anything else you have at Google.
          </dd>
          <dt>What your household enters</dt>
          <dd>Spendings with their amount, date, category and note, monthly income, budget goals, and the household’s name and settings.</dd>
          <dt>Reports</dt>
          <dd>Your question, the finished report, the database queries behind it, and what it cost. Only you can open your reports.</dd>
          <dt>Technical data</dt>
          <dd>Your IP address, your browser and when you signed in. This keeps you signed in and helps to stop attacks.</dd>
        </dl>
        <p>
          We need the first three to provide Spencer as agreed in the <Link href="/terms">Terms of use</Link> (Article 6(1)(b) GDPR), and
          the technical data because it’s in our interest to keep Spencer safe (Article 6(1)(f) GDPR). You don’t have to give us any of
          it, but Spencer can’t work without your Google account.
        </p>
      </LegalSection>

      <LegalSection title="Who else gets it">
        <dl>
          <dt>Your household</dt>
          <dd>Everyone in it sees its spendings, income and budget, and your name, email address and picture.</dd>
          <dt>Google</dt>
          <dd>Handles the sign-in. Profile pictures come straight from Google, which sees your IP address when they load.</dd>
          <dt>Supabase</dt>
          <dd>Stores the database, in Ireland, and handles the sign-in together with Google.</dd>
          <dt>Vercel</dt>
          <dd>Runs the app, in the United States. Everything you see or enter passes through it.</dd>
          <dt>Anthropic</dt>
          <dd>
            Its AI writes the reports. It only gets data when someone asks for one: the question, the entries it needs with their
            amounts, dates and notes, and the names of your household’s people, categories and buckets. Anthropic doesn’t train its AI on
            this. It deletes it within 30 days, unless the law or a check for misuse makes it keep it longer.
          </dd>
          <dt>Braintrust</dt>
          <dd>
            Helps us find faults in reports. It gets technical figures only, such as how long a report took and what it cost, and never
            your question or your data.
          </dd>
        </dl>
        <p>
          Apart from your household and Google’s sign-in, they all work for us under contracts that bind them to protect your data. We
          don’t sell it, and we only give it to anyone else if the law makes us.
        </p>
        <p>
          These companies also work outside the EU, above all in the United States. There, the EU’s standard contractual clauses protect
          your data, or the company is certified under the EU-US Data Privacy Framework.
        </p>
      </LegalSection>

      <LegalSection title="Who can look at it">
        <p>
          Whoever runs Spencer can technically open its database. We only look at your entries to fix a fault or because you ask us to.
        </p>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <ul>
          <li>Your account and your household’s entries stay until you delete them.</li>
          <li>
            If others are in your household, what you recorded stays with them under “Former member” when you delete your account. Your
            name, email address and reports go. Reports that others have already made may still show your name.
          </li>
          <li>
            Your IP address and browser go when you sign out, and the time you last signed in goes with your account. The logs of the
            companies that run our servers include IP addresses too, and go after 7 days at most.
          </li>
          <li>What each report cost stays, without your name.</li>
          <li>
            If you made a report on the day you delete your account, a code made from your email address stays, usually until the next
            day. It keeps the daily limit on reports working.
          </li>
          <li>Deleted data can remain in backups for up to 30 days.</li>
          <li>Google keeps Spencer on the list of apps connected to your Google account until you remove it there.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          Spencer only stores what it needs in your browser: a cookie that keeps you signed in, one that takes you back to an invite after
          you sign in, your choice of light or dark, and whether you’ve already seen the start screen. None of it tracks you, so there’s
          nothing to agree to.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          You can ask us what we store about you, have it corrected or deleted, get a copy to take with you, have us limit how we use it,
          and object to what we do because of our own interest. In Spencer you can change your entries yourself, and download or delete
          everything under Account. For the rest, write to {email}. We’ll answer within a month.
        </p>
        <p>You can also complain to a data protection authority, for example the one where you live.</p>
        <p>No decision about you is made by a computer alone.</p>
      </LegalSection>

      <LegalSection title="Changes to this notice">
        <p>If something important changes in how we use your data, we’ll tell you before it does.</p>
      </LegalSection>
    </LegalPage>
  );
}
