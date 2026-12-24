# Self-hosting Spencer

This guide sets up your own Spencer: a Supabase project for the data and the sign-in, a Google client for the sign-in itself, and the app, on your computer and then on Vercel. Reports and tracing are optional extras at the end.

Steps 1–5 give you Spencer on `http://localhost:3000`. Step 6 puts it online.

- [What you need](#what-you-need)
- [1. Get the code](#1-get-the-code)
- [2. Create the database](#2-create-the-database)
- [3. Choose who can sign in](#3-choose-who-can-sign-in)
- [4. Turn on Google sign-in](#4-turn-on-google-sign-in)
- [5. Configure and run](#5-configure-and-run)
- [6. Deploy to Vercel](#6-deploy-to-vercel)
- [7. Optional: reports](#7-optional-reports)
- [8. Optional: report tracing](#8-optional-report-tracing)
- [9. Optional: terms and privacy notice](#9-optional-terms-and-privacy-notice)
- [Looking after it](#looking-after-it): people, income, updates
- [Troubleshooting](#troubleshooting)
- [Reference](#reference): migrations and environment variables

## What you need

- **Node.js 22 or newer**, npm and Git.
- **A [Supabase](https://supabase.com) account.** The free plan is enough.
- **A [Google Cloud](https://console.cloud.google.com) account**, for Google sign-in.
- **A [Vercel](https://vercel.com) account and a GitHub account**, to run it online. Optional.
- **An [Anthropic API key](https://console.anthropic.com)**, for reports. Optional, and paid per use.

Use a separate Supabase project for each place Spencer runs (your computer, production). The data lives in the database, so a development server pointed at the production project reads and writes your family's real spendings.

## 1. Get the code

To deploy on Vercel later, first **fork** this repository on GitHub, because Vercel deploys from your own copy. Then clone it and install the dependencies:

```bash
git clone https://github.com/<your-account>/spencer.git
cd spencer
npm install
```

## 2. Create the database

1. In Supabase, create a project. Keep its **database password**: you need it once, below.
2. Find the **project ref**: it's the `<project-ref>` in the project URL `https://<project-ref>.supabase.co`, and it's also under _Project Settings → General_.
3. Apply the database migrations with the Supabase CLI. `npx` downloads the CLI the first time.

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>   # asks for the database password
   npx supabase db push                            # applies everything in supabase/migrations
   ```

   No CLI? Paste the files from `supabase/migrations/` into _SQL Editor_ instead, **every one, in numeric order**. They're idempotent, so running one twice is harmless.

A fresh database then has one household (named Family), the default categories and a budget. It has no people yet: that's the next step.

## 3. Choose who can sign in

Spencer is private. Only addresses on its allow-list can sign in, and the database enforces that: it won't create an account for, or show household data to, anyone who isn't listed. Add your family's Google addresses in _SQL Editor_:

```sql
insert into public.allowed_emails (email) values
  ('you@example.com'),
  ('partner@example.com')
on conflict do nothing;

-- You manage households and people from the app.
update public.allowed_emails set is_admin = true where email = 'you@example.com';
```

Everyone added this way shares one household: the same spendings, income and budget. As an admin, you can add more people from the app later, and [other families](#adding-another-family), each in a household of its own.

To let anyone with a Google account start a household of their own instead, see [Opening sign-up](#opening-sign-up).

The list is data, not code, so a deploy doesn't copy it. Add it to each Supabase project. Changes to it apply at once, with no redeploy.

## 4. Turn on Google sign-in

1. **Create the Google client.** In [Google Cloud Console](https://console.cloud.google.com) → _APIs & Services → Credentials_, create an **OAuth client ID** of type **Web application**, with this authorized redirect URI:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

   Google never needs your app's own address, in production either: the browser goes to Google through Supabase. Each Supabase project has its own callback, though, so a production project adds a second one here ([step 6](#6-deploy-to-vercel)).
2. **Let your family in.** While the Google app's consent screen is in _Testing_, only its test users can sign in. Add your family's Google accounts as test users, or publish the app.
3. **Connect it to Supabase.** In Supabase → _Authentication → Providers_, turn on **Google** and paste the client ID and secret. Turn the **Email** provider off on the same page: Spencer signs in only with Google, and an open email sign-up lets strangers probe the allow-list and trigger emails from your project.
4. **Allow the way back.** In _Authentication → URL Configuration_, set the **Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to the **Redirect URLs**. Step 6 adds your production address.

## 5. Configure and run

Copy the example settings:

```bash
cp .env.local.example .env.local
```

Then fill in `.env.local`:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The **publishable** key, `sb_publishable_…`, from _Project Settings → API Keys_. The legacy anon key also works. |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000`, as in the example. |

Start Spencer:

```bash
npm run dev
```

Open <http://localhost:3000> and sign in with an allow-listed Google account. Then:

1. Set up the household, in three steps: its name, currency, number format and time zone, what comes in each month, and your monthly budget. All of it can be changed later, in the sidebar or, on a phone, in the menu under your avatar (top right).
2. Add a spending. It shows up under **Month** and **Year**.
3. Optionally, adjust the categories under _Categories & budget_.

## 6. Deploy to Vercel

Spencer is a standard Next.js app: Vercel needs no adapter and no `vercel.json`, only the environment variables.

1. **Prepare the production database.** If you set Spencer up with a project for trying it out, create another Supabase project for production and repeat [steps 2 to 4](#2-create-the-database) for it. `npx supabase link` switches the CLI to the new project. One Google client can serve both projects: add the new project's callback, `https://<prod-project-ref>.supabase.co/auth/v1/callback`, to its redirect URIs.
2. **Import the project.** In Vercel, choose _Add New → Project_ and import your fork. Leave the build settings as they are.
3. **Pick the Node.js version.** In the project's settings, set **Node.js Version** to 22.x or 24.x.
4. **Set the environment.** In _Settings → Environment Variables_, add the variables from step 5 to **Production**. Use the production Supabase project's values, and set `NEXT_PUBLIC_SITE_URL` to `https://<your-domain>`, with no trailing slash. It's the one value not to copy from `.env.local`: in production, sign-in sends people back to it.
5. **Deploy**, and note the address Vercel gives you, or attach your own domain.
6. **Allow the production address in Supabase.** In the production project's _Authentication → URL Configuration_, set the **Site URL** to `https://<your-domain>` and add `https://<your-domain>/auth/callback` to the **Redirect URLs**. Google needs no change, unless you've restricted the client's _Authorized JavaScript origins_: then add your domain there.
7. **Smoke-test.** Open the site, sign in, add a spending, and check that it shows under **Month**.

Two things to know:

- **`NEXT_PUBLIC_*` values are built into the app.** After changing one in Vercel, redeploy; a restart isn't enough. Vercel passes changes to the other variables only to new deployments, so redeploy after those too.
- **Database changes don't deploy with the code.** Run `npx supabase db push` against the production project whenever an update brings new migrations. See [Updating](#updating).

<details>
<summary>Preview deployments</summary>

Each preview build gets its own `*.vercel.app` address, which matters in three ways:

- **Sign-in needs the preview's callback in the Supabase Redirect URLs.** A wildcard does that, but `https://*.vercel.app/auth/callback` trusts _every_ site on vercel.app as a sign-in redirect target. Use your project's prefix instead, `https://<your-project>-*.vercel.app/auth/callback`, or sign in only on production. The allow-list still decides who gets an account; a narrower redirect list is still safer.
- **`NEXT_PUBLIC_SITE_URL` decides where sign-in returns.** If the Preview environment sets it to the production domain, signing in on a preview lands on production. Leave it unset for Preview: it then follows the preview's own address.
- **Previews that share the production Supabase project use real data.** Give them their own project if that matters to you.

</details>

## 7. Optional: reports

Reports answer questions about your spending in plain language, for example "How much did we spend on groceries each month this year?". Each answer is a report with a short summary, charts, a table and a PDF download.

How it works:

- **Claude, Anthropic's model, plans each report and writes the SQL.** Spencer checks that SQL before running it.
- **The SQL runs under its own database login.** That login can only read your household's data, in a read-only transaction.
- **The questions and query results go to Anthropic's API.** So do your category, bucket and member names.

The design is in [the report engine spec](report-engine-spec.md).

**Cost.** In the evaluation set, a question costs about $0.05 in API usage. Spencer stops a single report at $0.50 and the whole deployment, all households together, at $5 a day, and a household can make 5 reports a day. The limits are in `reports.config.ts`.

1. **Create two secrets.** Generate two random values, one for the reports login's password and one for the key that signs each query's household. Hexadecimal values keep the password safe to put in a URL:

   ```bash
   openssl rand -hex 24   # the password
   openssl rand -hex 32   # the scope key
   ```

   Then store them in the Supabase project's _SQL Editor_. Each project where you want reports needs its own pair:

   ```sql
   alter role reports_login password '<the password>';
   select vault.create_secret('<the scope key>', 'reports_scope_key');
   ```

   Keep both values for the next step. Don't commit them anywhere.
2. **Configure the app.** `.env.local` has a commented-out reports section. Uncomment it and fill it in, and add the same variables to Vercel's **Production** environment:

   | Variable | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | An API key from the [Anthropic Console](https://console.anthropic.com). |
   | `SUPABASE_SECRET_KEY` | The **secret** key, `sb_secret_…`, from _Project Settings → API Keys_. The server saves each report with it. |
   | `REPORTS_SCOPE_KEY` | The scope key from step 1. |
   | `REPORTS_DATABASE_URL` | The **transaction pooler** connection string, from the dashboard's _Connect_ button (port 6543). Change the user to `reports_login.<project-ref>`, put in the password from step 1, and end it with `?sslmode=require`. |

   `REPORTS_DATABASE_URL` comes out like this, with the pooler host the dashboard shows:

   ```
   postgres://reports_login.<project-ref>:<the password>@<pooler-host>.pooler.supabase.com:6543/postgres?sslmode=require
   ```

3. **Try it.** Restart `npm run dev`, or redeploy. Then open _Reports_ and ask a question. If something is missing, Spencer says "Reports aren't set up" and names what's missing.

On Vercel, keep **Fluid compute** turned on. It's the default for new projects, and a report request can run for up to five minutes.

## 8. Optional: report tracing

Set `BRAINTRUST_API_KEY` to send a trace of each report to the `spencer-reports` project in [Braintrust](https://www.braintrust.dev). A trace holds metadata and metrics only: the models, stages, tokens, cost and timing, never the question, prompts, SQL or data. On Vercel, set the key for **Production** only. Tracing needs Node.js 22.18 or newer.

## 9. Optional: terms and privacy notice

If people outside your family use your Spencer, tell them who runs it and what happens to their data. Spencer comes with terms of use (`/terms`) and a privacy notice (`/privacy`), which stay hidden until you say who you are.

1. **Read both texts** and change what doesn't fit your copy. They are in `app/(legal)/`. The privacy notice names the companies and countries behind Spencer's own site, for example a Supabase project in Ireland, and it assumes that you have a data processing agreement with each of them. Vercel includes one only from its Pro plan. Both texts are a starting point, not legal advice: have someone who knows the law where you live check them.
2. **Set `OPERATOR_NAME` and `OPERATOR_EMAIL`**, and `OPERATOR_ADDRESS` if your country asks for a postal address, as EU countries do for public sites. Both texts show all three to anyone who opens them. On Vercel, redeploy afterwards.
3. **Check the sign-in page.** Below the Google button it now says what people accept by continuing, with a link to each text. Inside the app, both are at the end of the profile menu.

When you change a text, change its date too (`changed` in the page's file).

## Looking after it

### Adding someone

1. As the household's owner, open _Members & household_ and create an invite link. Send it to them. They sign in with any Google account and choose to join. A link works once, for 7 days, also while sign-up is closed.
2. While your Google app is in _Testing_, also add them as a test user.

An admin can also add a Google address to any household, in _Households_. That person joins the first time they sign in.

Everyone is in one household at a time. To move to another, they leave the first one, and what they recorded stays there.

No _Households_ in the sidebar or the menu? You aren't an admin yet. Set `is_admin` as in [step 3](#3-choose-who-can-sign-in).

### Adding another family

In _Households_, choose _New household_ and set its name, currency, number format and time zone. It starts with the default categories and budget. Then add the family's addresses to it. The first of them to sign in owns the household, and sets up its income and budget.

- **Families can't see each other's data.** Row-level security keeps every household to itself, and an admin gets no exception: the screen shows names, addresses and settings only. Whoever can open your Supabase project can read everything in it, though, so tell the other family that.
- **Reports share your API key** and the daily spending cap. Each household can make 5 a day.

### Opening sign-up

Sign-up is closed until an admin opens it: in _Households_, choose _Open sign-up_. From then on, anyone with a Google account can sign in and set up a household of their own, which they own. They can't see any other household. _Close sign-up_ stops new ones; the households that exist keep working.

Sign-up also stops by itself once there are 50 households. _Change limit_, in the same place, raises that, and sign-up goes on. You can still add households yourself when it's full.

Before you open it, publish the Google app, because in _Testing_ only its test users can sign in. Everyone's reports share your API key and the daily spending cap.

### What a household can use

| Limit | Default | Where to change it |
|---|---|---|
| Reports a day | 5 | `reportsPerDay` in `reports.config.ts` |
| New spendings, income and categories a day, together | 500 | `max_entries_per_day` in the database |
| People, with those who haven't signed in yet | 10 | `max_people` in the database |

A day starts at midnight UTC. To change the last two, run this in Supabase's SQL editor:

```sql
update private.settings set max_people = 12, max_entries_per_day = 1000;
```

Households that are over a new limit keep what they have. What you import in the SQL editor doesn't count.

### The household's owner

Each household has one owner, who can invite and remove people and change its name, currency, number format and time zone, under _Members & household_. They can also make someone else the owner. It's whoever set the household up. In one that an admin made, it's the first person to join. If the owner is removed, an admin in the household takes over, or else whoever joined first.

### Removing someone

The owner removes them in _Members & household_, or an admin removes their address in _Households_. That ends their access to all household data at once, through the app or the Supabase API, even in a session they already have, and voids the household's open invite links. Anyone but the owner or an admin can also leave by themselves.

What they recorded stays, under "Former member". If they come back to the same household, their name does too. While sign-up is open, they can start a household of their own, like anyone else.

Their account stays, without access to anything. They can delete it themselves: the login page offers that when they sign in, or the setup page while sign-up is open. If they ask you to do it, delete their user in Supabase, under _Authentication → Users_. What they recorded stays either way.

### Changing the currency, number format or time zone

Each household has its own. Its owner changes them in _Members & household_, and an admin in _Households_. Changing the currency changes how amounts are shown; it doesn't convert the ones already recorded.

The screen offers every currency in use and 47 number and date formats. Only a format that every browser and the server write the same way is on the list. For another one, set its language tag in _SQL Editor_:

```sql
update public.groups set locale = 'en-AU'
where id = '00000000-0000-0000-0000-000000000001';
```

(Earlier versions read `NEXT_PUBLIC_CURRENCY`, `NEXT_PUBLIC_LOCALE`, `NEXT_PUBLIC_TIMEZONE` and `ALLOWED_EMAILS` instead. Those variables no longer do anything. If yours weren't the defaults, `EUR`, `de-DE` and `Europe/Berlin`, set them on the household when you update.)

### Setting an income that has always applied

The _Monthly income_ screen changes the income from the current month on: past months keep their own figures, which is right for a raise. To set an income that applies to every month, past ones included, add a row dated far back, once, in _SQL Editor_:

```sql
insert into public.income (group_id, category, amount, effective_from)
values ('00000000-0000-0000-0000-000000000001', 'salary', 1234.56, '2000-01-01')  -- your amount
on conflict (group_id, category, effective_from) do update
  set amount = excluded.amount;
```

`00000000-0000-0000-0000-000000000001` is the household the migrations create, and `category` is an income category key: `salary`, `bonus`, `rental`, `investments` or `other` by default. Any later change in the app overrides the row from that month on.

### Updating

New versions of Spencer arrive in this repository. Bring them into your copy in this order, so the database is ready before the new code goes live. First, get the new code:

```bash
git remote add upstream https://github.com/gpeshans/spencer.git   # the first time only
git pull upstream main
npm install
```

If the update brings new files in `supabase/migrations/`, apply them to each Supabase project you use, one at a time:

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Then run `git push` to update your fork on GitHub, and Vercel deploys it.

## Troubleshooting

| Symptom | Cause |
|---|---|
| `/login?error=not_allowed` after Google | The address isn't on the allow-list. [Add it](#adding-someone). |
| `/login?error=auth` for an existing account | The sign-in exchange failed. Usually the callback URL is missing from the Supabase Redirect URLs. |
| Google shows `redirect_uri_mismatch` | The Google client is missing `https://<project-ref>.supabase.co/auth/v1/callback`. |
| Google shows `disallowed_useragent` | The site is open inside another app, such as LinkedIn or Messenger, where Google doesn't allow sign-in. Open it in the phone's browser. |
| Google shows "access blocked" or "not a test user" | The consent screen is still in _Testing_ and the account isn't a test user. |
| Sign-in on a preview lands on production | `NEXT_PUBLIC_SITE_URL` is set to the production domain in the Preview environment. |
| Signed in, but there are no categories to pick | The migrations weren't all applied. Run `npx supabase db push`. |
| Amounts or dates in the wrong format | See [Changing the currency, number format or time zone](#changing-the-currency-number-format-or-time-zone). |
| "Reports aren't set up: … is missing" | A reports variable is missing or too short. See [step 7](#7-optional-reports). |

## Reference

### Migrations

`npx supabase db push` applies these in order. Each file starts with a comment explaining it.

| Migration | What it adds |
|---|---|
| `0001_init` | Households (`groups`), `profiles`, `spendings`, `income`, `allowed_emails`; row-level security; a sign-up trigger that **rejects addresses missing from the allow-list** and otherwise creates the profile in the household. Seeds the Family household. |
| `0002_lock_allowed_emails` | Hides `allowed_emails` from the API: only the sign-up trigger reads it. |
| `0003_secure_functions` | Pins each function's `search_path` and moves the household lookup into a private schema. |
| `0004_buckets` | The four budget buckets, each spending's bucket, and `bucket_targets` (20 / 10 / 40 / 30 %). |
| `0005_editable_categories` | Per-household `categories`, seeded with 14 expense and 5 income categories. |
| `0006_edit_spendings` | Lets anyone in the household edit any spending. |
| `0007_tighten_table_grants` | Takes away Supabase's default table grants and gives each table only what it needs, so nobody can move households by editing their profile. |
| `0008_reporting` | The reports' read-only `reporting` schema and login, the signed household scope, and the report log tables. |
| `0009_reporting_hardening` | Checks that stop direct API writes from changing a spending's author or bucket or an income's creator, or storing over-long or malformed values; deny-by-default grants for future tables. |
| `0010_allow_list_gates_access` | The allow-list gates **all** data access, not only sign-up: removing an address cuts that account off at once. Limits on profile names and avatar URLs. |
| `0011_households_admin` | Several households: each allow-list entry names the household it joins, and each household has a locale and time zone. Admins, and the functions behind the _Households_ screen. |
| `0012_self_service_households` | Lets an admin open sign-up, so that anyone can start a household of their own. It starts closed. Each household gets an owner, who can change its settings. |
| `0013_invites_and_members` | Invite links, removing someone, leaving, and handing a household over. Coming off the allow-list now takes the person out of the household, so they can join another. |
| `0014_find_spendings` | The functions behind the _Spendings_ screen, which find spendings and add them up. |
| `0015_three_decimals` | Room for amounts with three decimals, as in dinars, and up to 12 digits before them. |
| `0016_starting_budget` | A new household's budget starts at 50 / 30 / 15 / 5 %. Households with people in them keep theirs. |
| `0017_report_scope_check` | Brings databases that applied an earlier version of `0008` to the current check of a report's signed household. |
| `0018_delete_account` | People can delete their account, or a household they are alone in. What they recorded in a shared household stays. |
| `0019_bucket_names` | Renames two buckets: "Savings & Investments" to Investments, and "Emergency" to Savings. The category Savings moves to the bucket of that name, past months included. Deploy the new code right after it. |
| `0020_default_categories` | The categories a new household starts with: 18 for expenses and 6 for income. Households that people are in keep theirs. |
| `0021_household_limits` | Limits for each household: reports and new entries a day, and people. Sign-up closes by itself at 50 households. Apply it before you deploy the new code. |

### Environment variables

`.env.local.example` lists them all with comments.

| Variable | Needed for | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | the app | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the app | `sb_publishable_…`, or the legacy anon key. |
| `NEXT_PUBLIC_SITE_URL` | production | This deployment's own address, without a trailing slash. Sign-in returns to it rather than trusting the request's forwarded host. |
| `ANTHROPIC_API_KEY` | reports | Server-only. |
| `SUPABASE_SECRET_KEY` | reports | `sb_secret_…`. Server-only. |
| `REPORTS_SCOPE_KEY` | reports | The same value as the Vault secret `reports_scope_key`, at least 32 characters. |
| `REPORTS_DATABASE_URL` | reports | The transaction pooler URL for `reports_login`, ending in `?sslmode=require`. |
| `BRAINTRUST_API_KEY` | tracing | Optional. On Vercel, Production only. |
| `OPERATOR_NAME`, `OPERATOR_EMAIL` | terms and privacy notice | Optional. Both appear once these two are set. |
| `OPERATOR_ADDRESS` | terms and privacy notice | Optional. A postal address, on one line. |

Every `NEXT_PUBLIC_*` value is built into the app: change it, then rebuild.
