<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
  <img src="docs/assets/banner-light.png" alt="Spencer, a simple family spending tracker: add a spending in a couple of taps, see where the month went, and keep the family budget on track.">
</picture>

# Spencer — Spending Tracer

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue)](LICENSE)

Spencer is a simple spending tracker for a family. Everyone adds what they spend from their own phone, in a couple of taps. The whole household then sees where the money goes, on a phone, a tablet or a computer: this month, this year, and against the budget you set together.

You run your own copy. Spencer is open source, and free accounts at Supabase, Google Cloud and Vercel are enough to host it. Your family's data lives in your own Supabase project.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/year-wide-dark.png">
    <img src="docs/assets/screenshots/year-wide-light.png" width="93%" alt="The Year screen on a computer, for 2026: income €50,400, spent €42,674.75 and saved €7,725.25, each month's spending against its income, the budget buckets against their goals, and a table of categories by month in which the months above average are shaded.">
  </picture>
</p>
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/add-dark.png">
    <img src="docs/assets/screenshots/add-light.png" width="23%" alt="The Add spending screen: an amount of €24.90, the Groceries category picked from a grid of categories, and the note Bakery.">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/month-dark.png">
    <img src="docs/assets/screenshots/month-light.png" width="23%" alt="The Month screen for December 2026: income €4,200, spent €3,528.06, €671.94 left, each budget bucket's spending against its goal, and a donut chart by category.">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/year-dark.png">
    <img src="docs/assets/screenshots/year-light.png" width="23%" alt="The Year screen for 2026: income, spent and saved, a bar chart of each month's spending against its income, and the budget buckets against their goals.">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshots/settings-dark.png">
    <img src="docs/assets/screenshots/settings-light.png" width="23%" alt="The Categories &amp; budget screen: the monthly budget, with each of the four buckets' share of the income in percent and in euros.">
  </picture>
</p>
<p align="center"><sub>The year on a computer; on a phone, adding a spending, the month, the year, and the budget. All the data is made up.</sub></p>

## What it does

- **Quick to add.** Type the amount, tap a category, done. A note is optional, and the date defaults to today.
- **Shared by the family.** Everyone signs in with Google and sees the same spendings, income and budget. Sign-up is closed until you open it, so only the people you list can sign in.
- **Room for more than one household.** Host Spencer for relatives or friends too. Each household has its own people and data, any currency in the world, its own number and date format and time zone, and can't see the others.
- **The month at a glance.** Income, spent and what's left; a chart by category; who spent what; and every spending, day by day.
- **A budget that keeps you honest.** Every category belongs to one of four buckets: needs, wants, savings & investments, and emergency. Each bucket has a target share of your income, and Month and Year show how you're doing against it.
- **The year in one screen.** Spending month by month, by category and by person.
- **Find any spending.** Search the notes, narrow it down by date, category, person or amount, and see what it adds up to.
- **Your data is yours.** Download your spendings and income as Excel files, which Numbers and Google Sheets open too. You can also delete your account whenever you like.
- **Your own categories.** Add, rename or archive them, and give them icons and colours.
- **Reports in plain language** (optional). Ask "What did we spend on groceries each month this year?" and get a report with charts, tables and a PDF. Claude writes it from read-only queries on your data.
- **At home on every screen.** Made for the phone in your hand, with room to look around on a tablet or a computer. Add it to your home screen to use it like an app. It comes in light and dark.

## Set it up

You need Node.js 22 or newer, a Supabase account and a Google Cloud account. To put Spencer online, you also need GitHub and Vercel accounts. This is the short version; the [self-hosting guide](docs/self-hosting.md) explains every step.

1. **Get the code.** Fork this repository, so that Vercel can deploy your copy later. Then clone your fork and run `npm install`.
2. **Create the database.** Create a project in [Supabase](https://supabase.com) and apply Spencer's migrations to it:

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```

3. **Choose who can sign in.** In Supabase's _SQL Editor_, add your family's Google addresses:

   ```sql
   insert into public.allowed_emails (email) values
     ('you@example.com'),
     ('partner@example.com');

   -- You manage households and people from the app.
   update public.allowed_emails set is_admin = true where email = 'you@example.com';
   ```

4. **Turn on Google sign-in.**
   - Create a Google OAuth client with the redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`.
   - In Supabase, turn on the Google provider and turn off the Email provider.
   - Allow `http://localhost:3000/auth/callback` as a redirect URL.

   [Details](docs/self-hosting.md#4-turn-on-google-sign-in).
5. **Configure and run.** Copy the example settings:

   ```bash
   cp .env.local.example .env.local
   ```

   In `.env.local`, fill in your Supabase URL and publishable key. Then start Spencer:

   ```bash
   npm run dev
   ```

   Open <http://localhost:3000> and sign in.
6. **Put it online** (optional).
   - Give production its own Supabase project, set up as in steps 2 to 4.
   - Import your fork into Vercel and give it the same settings, with `NEXT_PUBLIC_SITE_URL` set to your site's address.
   - In Supabase, allow that address as a redirect URL.

   [Details](docs/self-hosting.md#6-deploy-to-vercel).

Reports are optional, and they need an Anthropic API key: see [step 7 of the guide](docs/self-hosting.md#7-optional-reports).

## Using Spencer

The first time you sign in, Spencer asks for your household's name and currency, what comes in each month and how you want to split it. Then it gives you a link to invite the others. You can change all of it later. When you are in, a short guide shows you around.

On a phone, the main pages are in the bar at the bottom, and the rest are in the menu under your avatar, top right. On a tablet or a computer, they are all in the sidebar.

- **Add** is where Spencer opens on a phone. Type the amount, tap a category and save. Your most recent spendings are listed below, ready to edit. On a tablet or a computer, Spencer opens on the month instead, and **Add spending** is in the sidebar of every page.
- **Month** shows the income, what's spent and what's left, and each bucket against its goal. Tap a bucket to see its categories and spendings. Below that are the split by category and by person, and the month's spendings. The arrows go back to earlier months.
- **Year** sets each month's spending against its income, and lists every category by month. The months in which one cost more than usual stand out, and each amount opens its spendings. On a phone, tap **Compare the months** to see the table.
- **Spendings** lists everything your household has recorded. Search the notes, filter by date, category, person or amount, sort it, and read the total at the top. The download button saves everything that matches as an Excel file. On a phone, **Spendings** is in the menu under your avatar.
- **Monthly income** is where you set what comes in each month. It has a download button too, for every amount you've set and when it started.
- **Account** has your household's spendings and income in one Excel file, and it's where you can delete your account. If you share the household, what you recorded stays with the others. If you're alone in it, the household is deleted too. You'll find **Account** in the menu under your avatar.
- **The menu** under your avatar also has your family, the theme, the guide (_Show me around_), _Install app_ and _Sign out_.

## Documentation

- [Self-hosting Spencer](docs/self-hosting.md): the full setup, the deploy, reports, adding and removing people, updates and troubleshooting.
- [How Spencer works](docs/how-it-works.md): the household, budget buckets, reports, the security model and a map of the code.
- [The report engine spec](docs/report-engine-spec.md): the reports module's design in depth.

## Development

```bash
npm run dev    # the app, on http://localhost:3000
npm test       # the tests; the database tests run only while Docker is running
npm run lint
```

Spencer is built with Next.js 16 (App Router), React 19, TypeScript, Supabase (Postgres, Auth, row-level security), Tailwind CSS v4, shadcn/ui and Recharts.

## License

Spencer is licensed under the [Apache License 2.0](LICENSE). `packages/report-engine` has its own copy of the license, because it will also be published on its own as `querybrief`.

Some parts come from other projects, under their own licenses: shadcn/ui components, a script from Anthropic's claude-api skill, and the Lucide icons and fonts in the README's images. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
