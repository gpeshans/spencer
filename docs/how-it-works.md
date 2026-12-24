# How Spencer works

This page is for anyone who wants to understand or change Spencer. To set it up, see [Self-hosting Spencer](self-hosting.md).

- [The household](#the-household)
- [Spendings](#spendings)
- [Income](#income)
- [Categories and budget buckets](#categories-and-budget-buckets)
- [Month and Year](#month-and-year)
- [Finding spendings](#finding-spendings)
- [Downloading your data](#downloading-your-data)
- [Deleting an account](#deleting-an-account)
- [Reports](#reports)
- [Security](#security)
- [Project map](#project-map)

## The household

Each person belongs to a household: a row in `groups`. The migrations create one household, Family, and an admin can add more. The allow-list names the household each address joins, and the sign-up trigger puts the new account there. An admin can also open sign-up, so that anyone can set up a household of their own (`0012_self_service_households`). Each household has an owner, who can change its settings, invite people with a link, remove them, or hand the household over; everyone else can leave (`0013_invites_and_members`). Someone who leaves loses access at once, and what they recorded stays in the household under "Former member". People can also delete their account (see [Deleting an account](#deleting-an-account)). Row-level security scopes every table to the household of the person asking, so people in one household never see another's data. Each household has its own currency, number format and time zone, which decides what "today" and "this month" mean.

Whoever starts a household sets it up first (`app/welcome/`): its name and settings, what comes in each month and the monthly budget, and then a link to invite the others. So does the first person to join a household that an admin has made. Income and budget can be skipped, and everything can be changed later.

The first time someone is in the app, a guide lights up the parts of the navigation one after another (`components/guide.tsx`, with its steps in `lib/guide.ts`). That they have seen it is kept with their account, in Supabase Auth's user metadata, so it doesn't come back on their next device.

## Spendings

A spending has an amount, a category, a date, an optional note and the person who entered it. The database fills in the household and the person from the session, so a client can't choose them.

An amount can be typed either way, 12,50 or 12.50. Where it could mean two things, such as 1.234 in a household that writes 1,234.50, the form asks instead of guessing (`lib/amount-input.ts`). Amounts are stored with three decimals, for the currencies that need them, such as dinars (`0015_three_decimals`).

Tap the pencil on any spending, in the month's list or inside a bucket, to edit it; the bin icon deletes it. Anyone in the household can edit or delete any spending (`0006_edit_spendings`), but the author never changes. When a spending moves to another category, a trigger moves it to that category's bucket too.

## Income

Income is per category (salary, bonus and so on) and **effective-dated**: a change applies from the current month on, and every month before keeps its own figure. So a raise doesn't rewrite last year. A row dated far in the past applies to every month until a later one replaces it; see [Setting an income that has always applied](self-hosting.md#setting-an-income-that-has-always-applied).

## Categories and budget buckets

Each household has its own categories, which you edit in the app under _Categories & budget_: add, rename or archive them, and pick an icon and a colour. They live in `public.categories`, seeded with 18 expense and 6 income categories (`0020_default_categories`). Spendings refer to a category by its key, so archiving one keeps its history intact. `lib/categories.ts` keeps the catch-all **Other** at the end of every list.

Every expense category belongs to one of four **buckets**, which show how the income is split:

| Bucket | A new household's budget |
|---|---|
| Needs | 50 % |
| Wants | 30 % |
| Investments | 15 % |
| Savings | 5 % |

You choose each category's bucket and the monthly budget on the same screen; the four shares must add up to 100 %. A trigger copies the bucket onto each spending from its category, and the shares live in `bucket_targets` (`0004_buckets`, `0005_editable_categories`, `0016_starting_budget`, `0019_bucket_names`).

## Month and Year

**Month** shows the income, what's been spent and what's left; each bucket against its goal, with its categories and spendings a tap away; a donut by category; the split by person; and the month's spendings day by day.

**Year** shows the same for the whole year: income, spent and saved; each month's spending with its income marked over it; the buckets against their goals; the categories by month; and twelve stacked bars split by person.

In the table of categories by month, a shade marks an amount more than a tenth above the category's average month. The average counts the months that are over, from the household's first one. Where the amounts are long, the table counts in thousands or millions (`lib/year-view.ts`).

Both compare what was spent with the period before: all of it or, while the month or year isn't over, the same days of it. There is no comparison if the household only began recording on the way (`lib/comparison.ts`).

Each person keeps the same colour everywhere, assigned in the order people joined (`lib/members.ts`), so the colours don't shift from month to month.

## Finding spendings

**Spendings** searches the notes and filters by date, category, person and amount. It sorts by date or amount, shows 50 at a time, and adds up everything that matches, not only the 50 on the page.

The search, filters, order and page are all in the page's address (`lib/spendings-view.ts`), so a view can be bookmarked, and other pages can link to one. The database does the searching and the adding up, in two functions that run with the rights of the person asking (`0014_find_spendings`), so row-level security applies to them as it does to everything else.

## Downloading your data

**Spendings** and **Monthly income** each have a download button, which saves an Excel file (`app/api/export/`, `lib/export.ts`). The spendings are all those that match the filters, on every page; without filters, that's everything. The income is every amount ever set, with the day it started. **Account**, in the menu under your avatar, has both in one file. Anyone in the household can download them, since they can already see it all.

In the file, amounts are numbers and days are dates, so they sort and add up in any spreadsheet program, which shows the amounts the way its own region writes them. A note stays a text even when it looks like a formula, so opening the file can't run anything. The app puts the file together itself (`lib/xlsx.ts`): an Excel file is a zip archive with a few XML files in it.

## Deleting an account

People delete their own account under **Account** (`app/(app)/account/`). Someone without a household finds the button on the setup page, or on the login page while sign-up is closed. It takes effect at once, on every device, and nothing brings it back. The database does the deleting, in one step that either happens completely or not at all (`0018_delete_account`):

- **Someone who shares a household** loses their name, email address, picture and reports. What they recorded stays under "Former member". The spendings keep the deleted account's id, which leads to nobody, so that the household's past months don't change.
- **Someone who is alone in their household** deletes it with everything in it, and types a word first. They can also delete only the household, at the bottom of _Members & household_, and join another one with the same account.
- **An owner** with others in the household makes someone else the owner first.
- **An admin** can't delete their account in the app, so that Spencer never ends up without one.

Three things stay. The cost of each report request does, without a name, because the daily budget counts it. A report that someone else has made keeps the names it was written with. And if they made a report that day, a hash of their email address stays until someone uses Spencer on a later day, so that a new account doesn't start at zero again (`0021_household_limits`).

## Reports

Reports answer a question in plain language with a report: a headline, short insights, charts, tables and a PDF. The engine lives in `packages/report-engine`, to be published as `querybrief`, and [the report engine spec](report-engine-spec.md) describes it in full. In short:

1. **Understand and plan.** Claude, Anthropic's model, reads the question and plans the report's sections against a description of the reporting views (`supabase/reporting/semantic-model.json`). An unclear question gets a question back. A large plan, or one that might go over its budget, waits for your approval first.
2. **Write and check the SQL.** Claude writes each section's SQL, and code checks it with the real Postgres parser before it runs: a single `SELECT`, over the reporting views only, calling only allow-listed functions.
3. **Run it.** All of a report's SQL runs in one read-only transaction, under the separate `reports_login` database login, which sees only the asking household's rows.
4. **Verify and narrate.** Code recomputes the numbers it can with SQL compiled from the plan, and marks any section it couldn't verify. Claude then writes the headline and insights from the checked results. Every report says, on the page and in the PDF, that an AI wrote it. The PDF's properties say so too, for software that reads them.

## Security

- **Only people on the allow-list get in, and the database enforces it.** Sign-in is Google only. While sign-up is closed, as it is by default, the sign-up trigger refuses any address missing from `allowed_emails`. While it's open, a new account can read and write nothing until it creates its own household or accepts an invite, which also puts its address on the list. The household lookup behind every row-level security policy checks the list too (`0010_allow_list_gates_access`), so removing an address cuts that account off at once, even mid-session. Admins manage the list and the households from the app, through functions that check in the database who is asking (`0011_households_admin`); they get no access to other households' spendings or income.
- **An invite link works once, for 7 days.** Only a hash of it is stored, opening it changes nothing until the person chooses to join, and an owner can cancel it. Removing someone voids the household's open links. While any invite is open, the sign-up trigger lets a new address create an account, because it can't tell who was sent the link; that account can read and write nothing until it accepts one.
- **Every table is scoped and locked down.** Row-level security scopes each table to the household. Tables have only the grants they need (`0007_tighten_table_grants`). The allow-list itself is hidden from the API (`0002_lock_allowed_emails`). Direct API writes can't change a spending's author or store malformed values (`0009_reporting_hardening`).
- **Sign-in redirects are pinned.** In production, sign-in returns to `NEXT_PUBLIC_SITE_URL` rather than to a host named in the request's headers, so a spoofed header can't send someone elsewhere once they're signed in. The session cookies are `Secure` there too.
- **Reports are read-only.** Their SQL runs as a separate login, read-only, over views only. It's scoped to one household by a value signed with a key kept in Supabase Vault, so even wrong SQL can't reach another household's rows. Each report and each day have a spending cap (`reports.config.ts`).
- **One household can't use up what everyone shares.** It can make 5 reports and add 500 entries (spendings, income and categories) a day, and have 10 people. The database counts reports and entries as they happen (`0021_household_limits`), so deleting something frees nothing, and requests sent at the same moment can't pass a limit together. A day is a UTC day. Sign-up closes by itself at 50 households.
- **What leaves your Supabase project:**
  - Google sees sign-ins.
  - Anthropic sees report questions, their query results, and your category, bucket and person names, and only when someone runs a report.
  - Braintrust, if you set it up, sees report metadata only: models, stages, tokens, cost and timing.

  The privacy notice says the same to the people who sign in. Change it (`app/(legal)/privacy/page.tsx`) when this list changes.

## Phones, tablets and computers

Below 600 px, Spencer has a header, one column and a bar at the bottom. From 600 px, which takes in tablets and phones held sideways, a narrow sidebar with icons replaces both. From 1024 px the sidebar is wide enough for names, and Month and Year use two columns. The widths are in `app/globals.css` (`--breakpoint-tablet`), and lists and charts follow the width of their own column rather than the screen's. On Spendings, the list becomes a table once its column has room for one.

A phone opens on Add, to record something quickly. Everything else opens on Month (`proxy.ts`, `lib/start-page.ts`).

The login and invite pages share one scene (`components/scene.tsx`): the family's house at night, with the text beside it or, on a phone, below it. The house is a single drawing, `components/house.svg`. Link previews show it too, as a picture made by `npm run brand:assets`, which also draws the icons and splash screens. Run it again after changing the drawing or the logo (`lib/brand.ts`).

## Project map

```
app/
  (app)/                 signed-in screens, with the header and bottom bar, or the sidebar
    page.tsx             where phones start: Add spending
    add/                 Add spending
    overview/            Month
    year/                Year
    spendings/           Spendings: search, filter, sort and add up
    income/              Monthly income
    settings/            Categories & budget
    household/           Members, invites and the household's settings
    account/             your account: a download of everything, and deleting it
    admin/               Households and their people (admins only)
    reports/             Reports: ask a question, read a report
  api/reports/           report runs: start, follow, answer, approve, reject, PDF
  api/export/            spendings and income as Excel files
  (legal)/               terms of use and privacy notice, for anyone to read
  login/                 Google sign-in
  auth/callback/         the sign-in code exchange and the allow-list check
  invite/                where an invite link leads
  welcome/               the setup of a new household: settings, income, budget, invites
components/              the screens' parts; ui/ is shadcn/ui
lib/                     Supabase clients, session, categories, formatting, server actions, reports
packages/report-engine/  the report engine, published separately as querybrief
proxy.ts                 session refresh, the sign-in redirect and the start page (Next.js 16 Proxy)
reports.config.ts        the report engine's settings: models, limits, timeouts
supabase/migrations/     schema, row-level security and triggers (0001 → 0019)
supabase/reporting/      the semantic model the report planner reads
evals/reports/           the report evaluation: questions, made-up data, grading
scripts/                 report model, smoke-test and evaluation commands
tests/db/                database tests on a throwaway Postgres (needs Docker)
types/                   hand-written database types and view models
docs/                    these guides, the report engine spec and the README images
```

The app is a PWA: you can install it on a phone, a tablet or a computer, but it has no offline mode.

The installed app starts with a splash screen, the house at night, which goes as soon as the page is ready (`components/splash.tsx`, `.splash` in `app/globals.css`). iPhones and iPads show the same picture while they wait for the page, as an image made for their exact screen (`lib/splash.ts`). A new screen size needs a line there and `npm run brand:assets`.
