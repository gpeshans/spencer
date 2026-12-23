import { randomBytes } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ALICE, BOB, FAMILY, OTHER, prepareDatabase, type PreparedDatabase } from './fixtures';
import { assertHex, dockerAvailable } from './harness';
import { ACCEPT, as, householdOf, inRollback, invite, join, refused, signUp, status, type Tx } from './people';

/** Migration 0021: what one household can use, and how many households sign-up makes. Alice is the admin here. */

describe.skipIf(!dockerAvailable())('migration 0021: household limits', () => {
  let prepared: PreparedDatabase;
  /** Many connections, for what happens at the same moment: the fixtures' own has only one. */
  let crowd: postgres.Sql;

  beforeAll(async () => {
    prepared = await prepareDatabase();
    await prepared.db.admin`update public.allowed_emails set is_admin = true where email = 'alice@example.test'`;
    // The fixtures move Bob's profile only.
    await prepared.db.admin`update public.allowed_emails set group_id = ${OTHER} where email = 'bob@example.test'`;
    const password = randomBytes(16).toString('hex');
    assertHex(password);
    await prepared.db.admin.unsafe(`create role crowd login superuser password '${password}'`);
    crowd = postgres(prepared.db.url('crowd', password), { max: 12, onnotice: () => {} });
  }, 240_000);

  afterAll(async () => {
    await crowd?.end();
    await prepared?.db.stop();
  });

  const rolledBack = <T,>(run: (tx: Tx) => Promise<T>) => inRollback(prepared, run);

  const CREATE = 'select public.create_household($1, $2, $3, $4) as id';
  const SETTINGS = ['The Novaks', 'GBP', 'en-GB', 'Europe/London'];
  const ADD = `insert into public.spendings (amount, category) values (5, 'groceries')`;
  const ENTRIES_USED = 'PT429: Your household can add 3 entries a day. Try again tomorrow.';
  const FULL = '22023: This household is full: it can have 2 people.';
  const CLOSED = '42501: Sign-up is closed right now. Ask your family for an invite link.';

  it('starts with the limits that the docs name', async () => {
    const [limits] = await prepared.db.admin`select max_households, max_people, max_entries_per_day from private.settings`;
    expect(limits).toEqual({ max_households: 50, max_people: 10, max_entries_per_day: 500 });
  });

  describe('reports', () => {
    const report = (tx: Tx, person: string, household: string, perDay = 2) =>
      tx.savepoint(async (sp) => {
        await sp`set local role service_role`;
        await sp`select public.use_report(${person}, ${household}, ${perDay})`;
        await sp`reset role`;
        return 'counted';
      }).catch((error: { code?: string; message: string }) => `${error.code}: ${error.message}`);
    const USED_UP = 'PT429: Your household can make 2 reports a day. Try again tomorrow.';

    it('counts for everyone in the household together, and for each household by itself', async () => {
      await rolledBack(async (tx) => {
        const nina = await join(tx, 'nina@example.test');
        expect(await report(tx, ALICE, FAMILY)).toBe('counted');
        expect(await report(tx, nina, FAMILY)).toBe('counted');
        expect(await report(tx, nina, FAMILY)).toBe(USED_UP);
        expect(await report(tx, ALICE, FAMILY)).toBe(USED_UP);
        expect(await report(tx, BOB, OTHER)).toBe('counted');
      });
    });

    it('starts at zero on the next day, and forgets the day before', async () => {
      await rolledBack(async (tx) => {
        await report(tx, ALICE, FAMILY);
        await report(tx, ALICE, FAMILY);
        expect(await report(tx, ALICE, FAMILY)).toBe(USED_UP);
        await tx`update private.daily_usage set day = day - 1`;
        expect(await report(tx, ALICE, FAMILY)).toBe('counted');
        const days = await tx`select distinct day = (now() at time zone 'utc')::date as today from private.daily_usage`;
        expect([...days]).toEqual([{ today: true }]);
      });
    });

    it('doesn’t start at zero again with a new household or a new account', async () => {
      await rolledBack(async (tx) => {
        await tx`update private.settings set signup_open = true`;
        const nina = await signUp(tx, 'nina@example.test');
        const first = (await as(tx, nina, CREATE, SETTINGS))[0]!.id as string;
        await report(tx, nina, first);
        await report(tx, nina, first);

        await as(tx, nina, 'select public.delete_household()');
        const second = (await as(tx, nina, CREATE, SETTINGS))[0]!.id as string;
        expect(await report(tx, nina, second)).toBe(USED_UP);

        await as(tx, nina, 'select public.delete_account()');
        const again = await signUp(tx, 'Nina@example.test');
        const third = (await as(tx, again, CREATE, SETTINGS))[0]!.id as string;
        expect(await report(tx, again, third)).toBe(USED_UP);
        // A refused start isn't counted for the new household either.
        expect(await tx`select 1 from private.daily_usage where used_by = ${third} and kind = 'household_report'`).toHaveLength(0);
      });
    });

    it('stays at the limit when many start at the same moment', async () => {
      const { admin } = prepared.db;
      // Opens all the connections first: otherwise the starts queue up on the few that are ready.
      await Promise.all(Array.from({ length: 12 }, () => crowd`select pg_sleep(0.1)`));
      try {
        const starts = await Promise.all(
          Array.from({ length: 12 }, () =>
            crowd`select private.use_today('household_report', ${OTHER}, 5, 'Enough')`.then(
              () => 'counted',
              (error: { code: string }) => error.code,
            ),
          ),
        );
        expect(starts.filter((start) => start === 'counted')).toHaveLength(5);
        expect(starts.filter((start) => start === 'PT429')).toHaveLength(7);
      } finally {
        await admin`delete from private.daily_usage`;
      }
    });

    it('is counted by the server only', async () => {
      await rolledBack(async (tx) => {
        for (const who of [ALICE, null]) {
          expect(await refused(tx, who, 'select public.use_report($1, $2, 5)', [ALICE, FAMILY])).toMatch(/^42501: permission denied/);
          expect(await refused(tx, who, 'delete from private.daily_usage')).toMatch(/^42501: permission denied/);
        }
        expect(await refused(tx, ALICE, `select private.use_today('entry', 'x', 1, 'no')`)).toMatch(/^42501: permission denied/);
      });
    });

    it('never keeps an address in readable form', async () => {
      await rolledBack(async (tx) => {
        await report(tx, ALICE, FAMILY);
        const rows = await tx`select kind, used_by from private.daily_usage order by kind`;
        expect(rows.map(({ kind }) => kind)).toEqual(['household_report', 'person_report']);
        expect(rows[1]!.used_by).toMatch(/^[0-9a-f]{64}$/);
      });
    });
  });

  describe('new entries', () => {
    const limited = (run: (tx: Tx) => Promise<void>) =>
      rolledBack(async (tx) => {
        await tx`update private.settings set max_entries_per_day = 3`;
        await run(tx);
      });

    it('counts spendings, income and categories together, and deleting them frees nothing', async () => {
      await limited(async (tx) => {
        await as(tx, ALICE, ADD);
        await as(tx, ALICE, `insert into public.income (category, amount, effective_from) values ('bonus', 5, '2020-01-01')`);
        await as(tx, ALICE, `insert into public.categories (kind, key, label, icon_name, color, bucket, sort) values ('expense', 'pets', 'Pets', 'PawPrint', '#112233', 'wants', 500)`);
        await as(tx, ALICE, 'delete from public.spendings');
        expect(await refused(tx, ALICE, ADD)).toBe(ENTRIES_USED);
        // The other household has its own count.
        expect(await refused(tx, BOB, ADD)).toBe('allowed');
      });
    });

    it('takes none of a batch that goes over, and can’t be moved with a made-up date', async () => {
      await limited(async (tx) => {
        const before = (await as(tx, ALICE, 'select id from public.spendings')).length;
        const batch = `insert into public.spendings (amount, category, created_at)
          select 5, 'groceries', '2020-01-01' from generate_series(1, 4)`;
        expect(await refused(tx, ALICE, batch)).toBe(ENTRIES_USED);
        expect(await as(tx, ALICE, 'select id from public.spendings')).toHaveLength(before);
        // Nothing was added, so nothing was counted.
        expect(await refused(tx, ALICE, ADD)).toBe('allowed');
      });
    });

    it('still lets people change and delete what is there', async () => {
      await limited(async (tx) => {
        for (let i = 0; i < 3; i += 1) await as(tx, ALICE, ADD);
        expect(await refused(tx, ALICE, ADD)).toBe(ENTRIES_USED);
        expect(await refused(tx, ALICE, 'update public.spendings set amount = 6')).toBe('allowed');
        expect(await refused(tx, ALICE, 'delete from public.spendings')).toBe('allowed');
      });
    });

    it('can’t use up another household’s entries', async () => {
      await limited(async (tx) => {
        const intoOther = `insert into public.spendings (group_id, amount, category) values ($1, 5, 'groceries')`;
        for (let i = 0; i < 4; i += 1) expect(await refused(tx, ALICE, intoOther, [OTHER])).toMatch(/^42501/);
        expect(await tx`select 1 from private.daily_usage where used_by = ${OTHER}`).toHaveLength(0);
      });
    });

    it('doesn’t count a new household’s own categories, or an import by the operator', async () => {
      await limited(async (tx) => {
        await tx`update private.settings set signup_open = true`;
        const nina = await signUp(tx, 'nina@example.test');
        await as(tx, nina, CREATE, SETTINGS);
        await tx`insert into public.spendings (group_id, user_id, amount, category) select ${FAMILY}, ${ALICE}, 5, 'groceries' from generate_series(1, 5)`;
        expect(await tx`select 1 from private.daily_usage`).toHaveLength(0);
      });
    });
  });

  describe('people', () => {
    const limited = (run: (tx: Tx) => Promise<void>) =>
      rolledBack(async (tx) => {
        await tx`update private.settings set max_people = 2`;
        await run(tx);
      });

    it('makes no more invite links once the household is full', async () => {
      await limited(async (tx) => {
        await join(tx, 'nina@example.test');
        expect(await refused(tx, ALICE, 'select public.create_invite()')).toBe(FULL);
        await as(tx, ALICE, `select public.admin_remove_person('nina@example.test')`);
        expect(await refused(tx, ALICE, 'select public.create_invite()')).toBe('allowed');
      });
    });

    it('refuses an open link while the household is full, and keeps it good for later', async () => {
      await limited(async (tx) => {
        const [one, two] = [await invite(tx), await invite(tx)];
        const [nina, omar] = [await signUp(tx, 'nina@example.test'), await signUp(tx, 'omar@example.test')];
        await as(tx, nina, ACCEPT, [one]);
        expect(await refused(tx, omar, ACCEPT, [two])).toBe(FULL);
        expect(await householdOf(tx, omar)).toBeNull();

        await tx`update private.settings set max_people = 3`;
        await as(tx, omar, ACCEPT, [two]);
        expect(await householdOf(tx, omar)).toBe(FAMILY);
      });
    });

    it('lets only one of two people have the last place', async () => {
      const { admin } = prepared.db;
      const people = ['nina@example.test', 'omar@example.test'];
      const accept = (id: string, token: string) =>
        crowd
          .begin(async (tx) => {
            await as(tx as Tx, id, ACCEPT, [token]);
            // Keeps the first one open while the second one asks.
            await tx`select pg_sleep(0.3)`;
          })
          .then(
            () => 'joined',
            (error: { message: string }) => error.message,
          );
      try {
        await admin`update private.settings set max_people = 2`;
        const guests = await admin.begin(async (tx) => {
          const made = [];
          for (const email of people) made.push({ token: await invite(tx as Tx), id: await signUp(tx as Tx, email) });
          return made;
        });
        const results = await Promise.all(guests.map(({ id, token }) => accept(id, token)));
        expect(results.sort()).toEqual(['This household is full: it can have 2 people.', 'joined']);
      } finally {
        await admin`delete from public.allowed_emails where email = any(${people})`;
        await admin`delete from auth.users where email = any(${people})`;
        await admin`delete from private.invites`;
        await admin`update private.settings set max_people = 10`;
      }
    });

    it('counts someone who is listed but hasn’t signed in, also for an admin', async () => {
      await limited(async (tx) => {
        const add = 'select public.admin_add_person($1, $2)';
        await as(tx, ALICE, add, [FAMILY, 'nina@example.test']);
        expect(await refused(tx, ALICE, add, [FAMILY, 'omar@example.test'])).toBe(FULL);
        expect(await refused(tx, ALICE, add, [FAMILY, 'nina@example.test'])).toMatch(/^23505: Already added/);
      });
    });
  });

  describe('households', () => {
    const SET_MAX = 'select public.admin_set_max_households($1)';

    it('closes sign-up by itself, and opens it again once an admin raises the limit', async () => {
      await rolledBack(async (tx) => {
        await tx`update private.settings set signup_open = true, max_households = 3`;
        const [nina, omar] = [await signUp(tx, 'nina@example.test'), await signUp(tx, 'omar@example.test')];
        await as(tx, nina, CREATE, SETTINGS);

        expect(await as(tx, null, 'select public.signup_open() as open')).toEqual([{ open: false }]);
        expect(await status(tx, omar)).toBe('refused');
        expect(await refused(tx, omar, CREATE, SETTINGS)).toBe(CLOSED);
        await expect(tx.savepoint((sp) => signUp(sp as Tx, 'pia@example.test'))).rejects.toMatchObject({ code: '23514' });
        // The household that is there keeps working, and an admin can still make one.
        expect(await status(tx, nina)).toBe('member');
        expect(await refused(tx, ALICE, 'select public.admin_save_household(null, $1, $2, $3, $4)', SETTINGS)).toBe('allowed');
        // The admin's own switch hasn't moved.
        expect(await as(tx, ALICE, 'select * from public.admin_signup()')).toEqual([{ is_open: true, max_households: 3 }]);

        await as(tx, ALICE, SET_MAX, ['5']);
        expect(await status(tx, omar)).toBe('setup');
        expect(await refused(tx, omar, CREATE, SETTINGS)).toBe('allowed');
      });
    });

    it('lets only one of two people have the last place', async () => {
      const { admin } = prepared.db;
      const create = (id: string) =>
        crowd
          .begin(async (tx) => {
            await as(tx as Tx, id, CREATE, SETTINGS);
            await tx`select pg_sleep(0.3)`;
          })
          .then(
            () => 'created',
            (error: { message: string }) => error.message,
          );
      try {
        await admin`update private.settings set signup_open = true, max_households = 3`;
        const [nina, omar] = await admin.begin(async (tx) => [
          await signUp(tx as Tx, 'nina@example.test'),
          await signUp(tx as Tx, 'omar@example.test'),
        ]);
        const results = await Promise.all([create(nina!), create(omar!)]);
        expect(results.sort()).toEqual(['Sign-up is closed right now. Ask your family for an invite link.', 'created']);
      } finally {
        await admin`update private.settings set signup_open = false, max_households = 50`;
      }
    });

    it('only an admin sees or changes the limit', async () => {
      await rolledBack(async (tx) => {
        for (const statement of ['select public.admin_signup()', 'select public.admin_set_max_households(99)']) {
          expect(await refused(tx, BOB, statement)).toBe('42501: Not authorized');
          expect(await refused(tx, null, statement)).toMatch(/^42501: permission denied/);
        }
        for (const value of ['0', '-1', null]) {
          expect(await refused(tx, ALICE, SET_MAX, [value])).toBe('22023: Enter a number of households, 1 or more');
        }
      });
    });
  });
});
