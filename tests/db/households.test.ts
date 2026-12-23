import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { BUCKETS, DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from '@/lib/categories';

import { ALICE, BOB, FAMILY, OTHER, prepareDatabase, type PreparedDatabase } from './fixtures';
import { dockerAvailable } from './harness';
import { as, inRollback, oldBucketNames, refused, signUp, type Tx } from './people';

/**
 * Migration 0011: an address joins the household the allow-list names, and only
 * an admin can manage households and people. Alice is made the admin here.
 */

describe.skipIf(!dockerAvailable())('migration 0011: households and their admin', () => {
  let prepared: PreparedDatabase;

  beforeAll(async () => {
    prepared = await prepareDatabase();
    await prepared.db.admin`update public.allowed_emails set is_admin = true where email = 'alice@example.test'`;
  }, 240_000);

  afterAll(async () => {
    await prepared?.db.stop();
  });

  const rolledBack = <T,>(run: (tx: Tx) => Promise<T>) => inRollback(prepared, run);

  const CREATE = 'select public.admin_save_household(null, $1, $2, $3, $4) as id';
  const ADD = 'select public.admin_add_person($1, $2)';
  const REMOVE = 'select public.admin_remove_person($1)';

  it('puts a new family in its own household, with defaults, and nothing of anyone else', async () => {
    await rolledBack(async (tx) => {
      const [created] = await as(tx, ALICE, CREATE, [' New family ', 'GBP', 'en-GB', 'Europe/London']);
      const household = created!.id as string;
      await as(tx, ALICE, ADD, [household, ' New@Example.Test ']);
      const user = await signUp(tx, 'new@example.test');

      expect(await as(tx, user, 'select id, name, currency, locale, time_zone from public.groups')).toEqual([
        { id: household, name: 'New family', currency: 'GBP', locale: 'en-GB', time_zone: 'Europe/London' },
      ]);
      const [seen] = await as(
        tx,
        user,
        `select (select count(*) from public.spendings)::int as spendings, (select count(*) from public.income)::int as income,
           (select count(*) from public.profiles)::int as people, (select count(*) from public.categories)::int as categories,
           (select sum(target_pct) from public.bucket_targets)::int as targets`,
      );
      expect(seen).toEqual({ spendings: 0, income: 0, people: 1, categories: 24, targets: 100 });

      // What they record stays with them; the admin sees none of it.
      await as(tx, user, `insert into public.spendings (amount, category) values (5, 'groceries')`);
      const before = await as(tx, ALICE, 'select id from public.spendings where group_id <> $1', [FAMILY]);
      expect(before).toHaveLength(0);
    });
  });

  it('upgrades a list with people already on it: everyone stays where they are', async () => {
    const migration = readFileSync(new URL('../../supabase/migrations/0011_households_admin.sql', import.meta.url), 'utf8');
    await rolledBack(async (tx) => {
      // As before 0011, with an invited person who has never signed in.
      await tx`drop trigger allowed_emails_owner on public.allowed_emails`;
      await tx`alter table public.allowed_emails drop column group_id, drop column is_admin`;
      await tx`alter table public.groups drop column locale, drop column time_zone`;
      await tx`insert into public.allowed_emails (email) values ('Invited@example.test')`;
      await oldBucketNames(tx);
      await tx.unsafe(migration);
      const rows = await tx`select email, group_id, is_admin from public.allowed_emails order by lower(email)`;
      expect([...rows]).toEqual([
        { email: 'alice@example.test', group_id: FAMILY, is_admin: false },
        { email: 'bob@example.test', group_id: OTHER, is_admin: false },
        { email: 'Invited@example.test', group_id: FAMILY, is_admin: false },
      ]);
      const settings = await tx`select distinct currency, locale, time_zone from public.groups`;
      expect([...settings]).toEqual([{ currency: 'EUR', locale: 'de-DE', time_zone: 'Europe/Berlin' }]);
    });
  });

  const categoriesOf = async (tx: Tx, household: string) => [
    ...(await tx`
      select kind, key, label, icon_name as "iconName", color, bucket, sort, active
      from public.categories where group_id = ${household} order by kind, sort`),
  ];
  const DEFAULTS = [...DEFAULT_EXPENSE_CATEGORIES, ...DEFAULT_INCOME_CATEGORIES];

  it('gives a new household the categories and the budget that the app has as defaults', async () => {
    await rolledBack(async (tx) => {
      const [created] = await as(tx, ALICE, CREATE, ['New', 'MKD', 'en-AT', 'Europe/Skopje']);
      expect(await categoriesOf(tx, created!.id as string)).toEqual(DEFAULTS);
      // The first household of a new database has them too: nobody was in it as the migrations ran.
      expect(await categoriesOf(tx, FAMILY)).toEqual(DEFAULTS);
      const targets = await tx`select bucket, target_pct::float as share from public.bucket_targets where group_id = ${created!.id as string}`;
      expect(Object.fromEntries(targets.map(({ bucket, share }) => [bucket, share]))).toEqual(
        Object.fromEntries(BUCKETS.map(({ key, defaultTargetPct }) => [key, defaultTargetPct])),
      );
    });
  });

  it('gives the new categories to households that nobody has used, and leaves all others alone', async () => {
    const migration = readFileSync(new URL('../../supabase/migrations/0020_default_categories.sql', import.meta.url), 'utf8');
    await rolledBack(async (tx) => {
      const make = async (name: string) => (await as(tx, ALICE, CREATE, [name, 'EUR', 'de-DE', 'Europe/Berlin']))[0]!.id as string;
      const [waiting, joined, left, earning] = [await make('Waiting'), await make('Joined'), await make('Left'), await make('Earning')];
      await tx`insert into public.allowed_emails (email, group_id) values ('first@example.test', ${joined}), ('waiting@example.test', ${waiting})`;
      await signUp(tx, 'first@example.test');
      // As before 0020, in short: one category that is gone now, and one with its old name.
      await tx`delete from public.categories where key not in ('dining', 'salary')`;
      await tx`update public.categories set label = 'Dining' where key = 'dining'`;
      await tx`
        insert into public.categories (group_id, kind, key, label, bucket)
        select id, 'expense', 'emergency', 'Emergency', 'savings' from public.groups`;
      // Nobody is in the last two any more, but what was recorded is still there.
      await tx`insert into public.spendings (group_id, user_id, amount, category) values (${left}, ${ALICE}, 5, 'emergency')`;
      await tx`insert into public.income (group_id, category, amount) values (${earning}, 'salary', 5)`;
      const used = [FAMILY, OTHER, joined, left, earning];
      const categories = async () => {
        const lists = [];
        for (const household of used) lists.push(await categoriesOf(tx, household));
        return lists;
      };
      const before = await categories();

      await tx`set local role postgres`;
      // The second time, it changes nothing.
      for (const time of ['first', 'second']) {
        await tx.unsafe(migration);
        expect(await categoriesOf(tx, waiting), time).toEqual(DEFAULTS);
        expect(await categories(), time).toEqual(before);
      }
      await tx`reset role`;
    });
  });

  it('gives that budget to a household nobody has been in, and leaves all others alone', async () => {
    const migration = readFileSync(new URL('../../supabase/migrations/0016_starting_budget.sql', import.meta.url), 'utf8');
    const START = 'needs 50, wants 30, savings 15, emergency 5';
    const OLD = 'needs 20, wants 10, savings 40, emergency 30';
    await rolledBack(async (tx) => {
      const make = async (name: string) => (await as(tx, ALICE, CREATE, [name, 'EUR', 'de-DE', 'Europe/Berlin']))[0]!.id as string;
      const [waiting, joined, left] = [await make('Waiting'), await make('Joined'), await make('Left')];
      await tx`insert into public.allowed_emails (email, group_id) values ('first@example.test', ${joined})`;
      await signUp(tx, 'first@example.test');
      const budget = async (id: string) => {
        const rows = await tx`select bucket || ' ' || target_pct::int as share from public.bucket_targets where group_id = ${id} order by bucket`;
        return rows.map(({ share }) => share).join(', ');
      };
      await oldBucketNames(tx);
      // Everyone has left the last one, but what they recorded is still there.
      await tx`insert into public.spendings (group_id, user_id, amount, category, bucket) values (${left}, ${ALICE}, 5, 'groceries', 'needs')`;
      await tx`
        update public.bucket_targets
        set target_pct = case bucket when 'needs' then 20 when 'wants' then 10 when 'savings' then 40 else 30 end`;

      await tx`set local role postgres`;
      await tx.unsafe(migration);
      await tx`reset role`;
      expect(await budget(waiting)).toBe(START);
      expect(await budget(joined)).toBe(OLD);
      expect(await budget(left)).toBe(OLD);
      expect(await budget(FAMILY)).toBe(OLD);
    });
  });

  it('names the last two buckets Investments and Savings, and the category Savings moves along with its past', async () => {
    const migration = readFileSync(new URL('../../supabase/migrations/0019_bucket_names.sql', import.meta.url), 'utf8');
    await rolledBack(async (tx) => {
      const elsewhere = (await as(tx, ALICE, CREATE, ['Savings are needs here', 'EUR', 'de-DE', 'Europe/Berlin']))[0]!.id as string;
      // As before 0019: savings and investments share a bucket, and emergencies have their own.
      await oldBucketNames(tx);
      await tx`update public.categories set bucket = 'savings' where kind = 'expense' and key = 'savings'`;
      await tx`insert into public.categories (group_id, kind, key, label, bucket) values (${FAMILY}, 'expense', 'emergency', 'Emergency', 'emergency')`;
      await tx`
        update public.bucket_targets
        set target_pct = case bucket when 'needs' then 40 when 'wants' then 10 when 'savings' then 30 else 20 end`;
      const spend = (household: string, category: string, amount: number) =>
        tx`insert into public.spendings (group_id, user_id, category, amount, description) values (${household}, ${ALICE}, ${category}, ${amount}, 'Aside')`;
      await spend(FAMILY, 'savings', 1);
      await spend(FAMILY, 'investments', 2);
      await spend(FAMILY, 'emergency', 3);
      await spend(elsewhere, 'savings', 4);
      await tx`update public.categories set bucket = 'needs' where group_id = ${elsewhere} and kind = 'expense' and key = 'savings'`;
      await spend(elsewhere, 'savings', 5);
      await spend(FAMILY, 'dining', 6);

      const aside = async () => {
        const rows = await tx`select amount::int, category, bucket from public.spendings where description = 'Aside' order by amount`;
        return rows.map(({ amount, category, bucket }) => `${amount} ${category}: ${bucket}`);
      };
      const others = () => tx`select * from public.spendings where description is distinct from 'Aside' order by id`;
      expect(await aside()).toEqual(['1 savings: savings', '2 investments: savings', '3 emergency: emergency', '4 savings: savings', '5 savings: needs', '6 dining: wants']);
      const untouched = [...(await others())];

      await tx`set local role postgres`;
      // The second time, it changes nothing.
      for (const time of ['first', 'second']) {
        await tx.unsafe(migration);
        expect(await aside(), time).toEqual([
          '1 savings: savings',
          '2 investments: investments',
          '3 emergency: savings',
          // This household had moved the category itself, so only the name changes.
          '4 savings: investments',
          '5 savings: needs',
          '6 dining: wants',
        ]);
        const goals = await tx`select bucket, target_pct::int as share from public.bucket_targets where group_id = ${FAMILY} order by bucket`;
        expect(goals.map(({ bucket, share }) => `${bucket} ${share}`), time).toEqual(['needs 40', 'wants 10', 'investments 30', 'savings 20']);
      }
      await tx`reset role`;
      expect([...(await others())]).toEqual(untouched);

      // Reports name them the way people see them.
      for (const view of ['categories', 'spendings', 'bucket_targets']) {
        const names = await tx`select distinct bucket from ${tx(`reporting.${view}`)} where bucket is not null order by 1`;
        expect(names.map(({ bucket }) => bucket), view).toEqual(['Investments', 'Needs', 'Savings', 'Wants']);
      }
    });
  });

  it('puts an address added by hand in the oldest household, and still refuses strangers', async () => {
    await rolledBack(async (tx) => {
      await tx`insert into public.allowed_emails (email) values ('partner@example.test')`;
      const user = await signUp(tx, 'partner@example.test');
      const [profile] = await tx`select group_id from public.profiles where id = ${user}`;
      expect(profile!.group_id).toBe(FAMILY);
      await expect(tx.savepoint((sp) => signUp(sp as Tx, 'stranger@example.test'))).rejects.toMatchObject({ code: '23514' });
    });
  });

  it('refuses everyone but the admin', async () => {
    await rolledBack(async (tx) => {
      const calls: [string, (string | null)[]][] = [
        ['select * from public.admin_households()', []],
        [CREATE, ['Mine', 'EUR', 'de-DE', 'Europe/Berlin']],
        ['select public.admin_save_household($1, $2, $3, $4, $5)', [FAMILY, 'Taken', 'EUR', 'de-DE', 'Europe/Berlin']],
        [ADD, [FAMILY, 'mallory@example.test']],
        [REMOVE, ['alice@example.test']],
      ];
      for (const [statement, params] of calls) {
        expect(await refused(tx, BOB, statement, params), statement).toBe('42501: Not authorized');
        expect(await refused(tx, null, statement, params), statement).toMatch(/^42501: permission denied/);
      }
      // Nor by going around the functions.
      expect(await refused(tx, BOB, 'update public.allowed_emails set is_admin = true')).toMatch(/^42501/);
      expect(await refused(tx, BOB, `update public.groups set currency = 'USD'`)).toMatch(/^42501/);
      expect(await as(tx, BOB, 'select public.is_admin() as admin')).toEqual([{ admin: false }]);
      expect(await as(tx, ALICE, 'select public.is_admin() as admin')).toEqual([{ admin: true }]);
      // An admin taken off the allow-list is no longer one.
      await tx`delete from public.allowed_emails where email = 'alice@example.test'`;
      expect(await refused(tx, ALICE, 'select * from public.admin_households()')).toBe('42501: Not authorized');
    });
  });

  it('lists households and people, by where their data is', async () => {
    await rolledBack(async (tx) => {
      await as(tx, ALICE, ADD, [OTHER, 'invited@example.test']);
      const households = await as(tx, ALICE, 'select id, people from public.admin_households()');
      expect(households).toEqual([
        { id: FAMILY, people: [{ email: 'alice@example.test', name: 'Alice', joined: true, isAdmin: true }] },
        {
          id: OTHER,
          people: [
            // The fixture moved Bob's profile by hand, so his allow-list entry still names Family.
            { email: 'bob@example.test', name: 'Bob', joined: true, isAdmin: false },
            { email: 'invited@example.test', name: null, joined: false, isAdmin: false },
          ],
        },
      ]);
    });
  });

  it('removes a person at once, and lets them back to their data, or into another household', async () => {
    await rolledBack(async (tx) => {
      const spendings = 'select count(*)::int as n from public.spendings';
      await as(tx, ALICE, REMOVE, ['BOB@example.test']);
      expect(await as(tx, BOB, spendings)).toEqual([{ n: 0 }]);
      await as(tx, ALICE, ADD, [OTHER, 'bob@example.test']);
      expect(await as(tx, BOB, spendings)).toEqual([{ n: 1 }]);
      expect(await refused(tx, ALICE, ADD, [FAMILY, 'bob@example.test'])).toBe('23505: They already belong to Other household');
      // Since 0013 a removed person isn't tied to the household they were in.
      await as(tx, ALICE, REMOVE, ['bob@example.test']);
      await as(tx, ALICE, ADD, [FAMILY, 'bob@example.test']);
      expect(await as(tx, BOB, 'select id from public.groups')).toEqual([{ id: FAMILY }]);
      expect(await as(tx, BOB, `select id from public.spendings where description = 'Bread'`)).toEqual([]);
      expect(await refused(tx, ALICE, REMOVE, ['alice@example.test'])).toBe("22023: You can't remove yourself");
    });
  });

  it('refuses bad input', async () => {
    await rolledBack(async (tx) => {
      expect(await refused(tx, ALICE, ADD, [FAMILY, 'nonsense'])).toContain('valid email');
      expect(await refused(tx, ALICE, ADD, [FAMILY, null])).toContain('valid email');
      expect(await refused(tx, ALICE, ADD, [FAMILY, 'Alice@example.test'])).toContain('Already added to Family');
      expect(await refused(tx, ALICE, ADD, [randomUUID(), 'x@example.test'])).toContain('Household not found');
      expect(await refused(tx, ALICE, CREATE, ['X', 'EUR', 'de-DE', 'Mars/Base'])).toContain('Unknown time zone');
      expect(await refused(tx, ALICE, CREATE, ['X', 'euro', 'de-DE', 'Europe/Berlin'])).toContain('groups_currency_code');
      expect(await refused(tx, ALICE, CREATE, ['X', 'EUR', 'x"y', 'Europe/Berlin'])).toContain('groups_locale_tag');
      expect(await refused(tx, ALICE, CREATE, ['  ', 'EUR', 'de-DE', 'Europe/Berlin'])).toContain('groups_name_len');
    });
  });
});
