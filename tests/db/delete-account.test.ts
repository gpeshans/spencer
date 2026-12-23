import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ALICE, BOB, FAMILY, OTHER, prepareDatabase, type PreparedDatabase } from './fixtures';
import { assertHex, dockerAvailable } from './harness';
import { ACCEPT, as, GONE, householdOf, inRollback, invite, join, NOT_YOURS, ownerOf, refused, signUp, status, type Tx } from './people';

/**
 * Migration 0018: deleting an account, or a household someone is alone in.
 * Alice owns Family and Bob owns the other household, each alone in it.
 */

describe.skipIf(!dockerAvailable())('migration 0018: deleting an account', () => {
  let prepared: PreparedDatabase;

  beforeAll(async () => {
    prepared = await prepareDatabase();
    // The fixture moves Bob by hand, which leaves the other household without an owner.
    await prepared.db.admin`update public.allowed_emails set group_id = ${OTHER} where email = 'bob@example.test'`;
    await prepared.db.admin`select private.ensure_owner(id) from public.groups`;
  }, 240_000);

  afterAll(async () => {
    await prepared?.db.stop();
  });

  const rolledBack = <T,>(run: (tx: Tx) => Promise<T>) => inRollback(prepared, run);

  const DELETE_ACCOUNT = 'select public.delete_account()';
  const DELETE_HOUSEHOLD = 'select public.delete_household()';

  /** A report by someone that cost 25 cents, with all that is stored about one. */
  const addReport = async (tx: Tx, owner: string, household: string) => {
    const [run] = await tx`
      insert into public.report_runs (owner_id, group_id, request) values (${owner}, ${household}, 'How much?') returning id`;
    await tx`insert into public.report_queries (run_id, section_id, source, sql) values (${run!.id}, 'total', 'llm', 'select 1')`;
    await tx`
      insert into public.report_llm_calls (run_id, owner_id, stage, model_requested, cost_usd)
      values (${run!.id}, ${owner}, 'plan', 'claude-opus-5-5', 0.25)`;
    await tx`insert into public.report_events (actor_id, group_id, run_id, action) values (${owner}, ${household}, ${run!.id}, 'create')`;
    await tx`
      insert into public.report_templates (owner_id, group_id, title, request, plan, plan_hash, queries)
      values (${owner}, ${household}, 'Monthly', 'How much?', '{}'::jsonb, 'h', '[]'::jsonb)`;
  };

  /** How many rows a household has in each table that refers to it, whichever those are. */
  const rowsOf = async (tx: Tx, household: string) => {
    const references = await tx`
      select c.conrelid::regclass::text as name, a.attname as column_name
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f' and c.confrelid = 'public.groups'::regclass
      order by 1`;
    const rows: Record<string, number> = {};
    for (const { name, column_name } of references) {
      const [found] = await tx.unsafe(`select count(*)::int as count from ${name} where ${column_name} = $1`, [household]);
      rows[name] = found!.count;
    }
    return rows;
  };

  const ids = async (tx: Tx, table: 'auth.users' | 'public.groups') => (await tx.unsafe(`select id from ${table}`)).map(({ id }) => id);

  it('keeps what someone recorded exactly as it was, by a former member', async () => {
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      await as(tx, nina, `insert into public.spendings (amount, category, description) values (5, 'groceries', 'Bread')`);
      await as(tx, nina, `insert into public.income (category, amount, effective_from) values ('rental', 300, '2026-01-01')`);
      // Bread was a need that day. An update would make it what the category is today.
      await tx`update public.categories set bucket = 'wants' where group_id = ${FAMILY} and key = 'groceries'`;
      await addReport(tx, nina, FAMILY);
      await invite(tx);
      const recorded = async () => [
        ...(await tx`select * from public.spendings order by id`),
        ...(await tx`select id, group_id, category, amount, effective_from from public.income order by id`),
      ];
      const before = await recorded();
      expect(before).toContainEqual(expect.objectContaining({ description: 'Bread', bucket: 'needs', user_id: nina }));

      await as(tx, nina, DELETE_ACCOUNT);

      expect(await recorded()).toEqual(before);
      expect(await as(tx, ALICE, 'select description from public.find_spendings(former_members => true)')).toEqual([{ description: 'Bread' }]);
      expect(await ownerOf(tx, FAMILY)).toBe(ALICE);

      expect(await ids(tx, 'auth.users')).not.toContain(nina);
      const [left] = await tx`
        select
          (select count(*)::int from public.profiles where id = ${nina} or email = 'nina@example.test') as profiles,
          (select count(*)::int from public.allowed_emails where email = 'nina@example.test') as listed,
          (select count(*)::int from public.report_runs) as runs,
          (select count(*)::int from public.report_templates) as templates,
          (select count(*)::int from public.report_events where actor_id is not null) as events,
          -- They may have kept a link.
          (select count(*)::int from private.invites) as invites`;
      expect(left).toEqual({ profiles: 0, listed: 0, runs: 0, templates: 0, events: 0, invites: 0 });
      // The daily budget still counts what the report cost.
      expect([...(await tx`select run_id, owner_id, cost_usd::float as cost from public.report_llm_calls`)]).toEqual([
        { run_id: null, owner_id: null, cost: 0.25 },
      ]);
    });
  });

  it('has an owner hand the household over first', async () => {
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      expect(await refused(tx, ALICE, DELETE_ACCOUNT)).toBe('22023: Hand the household over to someone else first');
      expect(await householdOf(tx, ALICE)).toBe(FAMILY);

      const before = await as(tx, nina, 'select * from public.spendings order by id');
      await as(tx, ALICE, 'select public.hand_over_household($1)', [nina]);
      await as(tx, ALICE, DELETE_ACCOUNT);
      expect(await ids(tx, 'auth.users')).not.toContain(ALICE);
      expect(await ownerOf(tx, FAMILY)).toBe(nina);
      expect(await as(tx, nina, 'select * from public.spendings order by id')).toEqual(before);
    });
  });

  it('takes along the household of someone who is alone in it, and nothing of another', async () => {
    await rolledBack(async (tx) => {
      for (const [owner, household] of [[ALICE, FAMILY], [BOB, OTHER]] as const) {
        await addReport(tx, owner, household);
        await invite(tx, owner);
        await tx`insert into public.allowed_emails (email, group_id) values (${`never-came-${household}@example.test`}, ${household})`;
      }
      await tx`insert into public.bucket_targets (group_id, bucket, target_pct) values (${OTHER}, 'needs', 50)`;
      const others = await rowsOf(tx, FAMILY);
      // Each table has something to lose. A new one that belongs to a household fails here until it's in this test.
      expect(Object.entries(await rowsOf(tx, OTHER)).filter(([, rows]) => rows === 0)).toEqual([]);

      await as(tx, BOB, DELETE_ACCOUNT);

      expect(Object.entries(await rowsOf(tx, OTHER)).filter(([, rows]) => rows > 0)).toEqual([]);
      expect(await rowsOf(tx, FAMILY)).toEqual(others);
      expect(await ids(tx, 'public.groups')).toEqual([FAMILY]);
      expect(await ids(tx, 'auth.users')).toEqual([ALICE]);
      expect([...(await tx`select sum(cost_usd)::float as spent from public.report_llm_calls`)]).toEqual([{ spent: 0.5 }]);
    });
  });

  it('lets someone who is alone delete the household, keep the account and join another', async () => {
    await rolledBack(async (tx) => {
      const token = await invite(tx);
      expect(await refused(tx, BOB, ACCEPT, [token])).toBe('23505: You already belong to another household');

      await as(tx, BOB, DELETE_HOUSEHOLD);
      expect(await ids(tx, 'public.groups')).toEqual([FAMILY]);
      expect(await ids(tx, 'auth.users')).toContain(BOB);
      expect(await householdOf(tx, BOB)).toBeNull();

      await as(tx, BOB, ACCEPT, [token]);
      expect(await householdOf(tx, BOB)).toBe(FAMILY);
      expect(await ownerOf(tx, FAMILY)).toBe(ALICE);
    });
  });

  it('deletes a household only for its owner, and never one that others are in', async () => {
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      expect(await refused(tx, nina, DELETE_HOUSEHOLD)).toBe(NOT_YOURS);
      expect(await refused(tx, ALICE, DELETE_HOUSEHOLD)).toBe("22023: You're not the only one in this household");
      for (const statement of [DELETE_ACCOUNT, DELETE_HOUSEHOLD]) {
        expect(await refused(tx, null, statement), statement).toMatch(/^42501: permission denied/);
      }
      expect(await ids(tx, 'public.groups')).toHaveLength(2);
    });
  });

  it('keeps admins, who look after everyone’s households', async () => {
    await rolledBack(async (tx) => {
      await tx`update public.allowed_emails set is_admin = true where email = 'alice@example.test'`;
      for (const statement of [DELETE_ACCOUNT, DELETE_HOUSEHOLD]) {
        expect(await refused(tx, ALICE, statement), statement).toBe("22023: An admin can't delete their household");
      }
      await join(tx, 'nina@example.test');
      expect(await refused(tx, ALICE, DELETE_ACCOUNT)).toBe("22023: An admin can't leave their household");
      expect(await householdOf(tx, ALICE)).toBe(FAMILY);
    });
  });

  it('deletes an account without a household, whose address can sign up again', async () => {
    await rolledBack(async (tx) => {
      await tx`update private.settings set signup_open = true`;
      const nina = await signUp(tx, 'nina@example.test');
      expect(await refused(tx, nina, DELETE_HOUSEHOLD)).toBe(NOT_YOURS);
      await as(tx, nina, DELETE_ACCOUNT);
      expect(await ids(tx, 'auth.users')).not.toContain(nina);
      expect(await status(tx, await signUp(tx, 'nina@example.test'))).toBe('setup');
    });
  });

  // An access token can't be taken back: it works until it runs out, up to an hour later.
  it('leaves nothing to do with a deleted account’s last access token', async () => {
    await rolledBack(async (tx) => {
      await tx`update private.settings set signup_open = true`;
      const nina = await join(tx, 'nina@example.test');
      await as(tx, nina, DELETE_ACCOUNT);
      const token = await invite(tx);

      for (const table of ['groups', 'profiles', 'spendings', 'income', 'categories', 'bucket_targets', 'report_runs', 'report_llm_calls']) {
        expect(await as(tx, nina, `select * from public.${table}`), table).toEqual([]);
      }
      expect(await refused(tx, nina, `insert into public.spendings (amount, category) values (5, 'groceries')`)).not.toBe('allowed');
      expect(await refused(tx, nina, `select public.create_household('The Novaks', 'EUR', 'de-DE', 'Europe/Berlin')`)).toBe(NOT_YOURS);
      expect(await refused(tx, nina, ACCEPT, [token])).toBe(NOT_YOURS);

      expect(await ids(tx, 'public.groups')).toHaveLength(2);
      expect(await as(tx, ALICE, 'select id from public.open_invites()')).toHaveLength(1);
      // Pressing the button twice does no harm.
      expect(await refused(tx, nina, DELETE_ACCOUNT)).toBe('allowed');
    });
  });

  it('changes no row when it is applied, and can be applied again', async () => {
    const migration = readFileSync(new URL('../../supabase/migrations/0018_delete_account.sql', import.meta.url), 'utf8');
    await rolledBack(async (tx) => {
      await tx`
        alter table public.spendings
          add constraint spendings_user_id_fkey foreign key (user_id) references public.profiles (id)`;
      const rows = async () => [...(await tx`select * from public.spendings order by id`), ...(await tx`select * from public.income order by id`)];
      const before = await rows();
      await tx.unsafe(migration);
      expect(await rows()).toEqual(before);
      await as(tx, BOB, DELETE_ACCOUNT);
    });
  });

  // Last, because it can't be rolled back: two people at once need two connections that commit.
  it('never deletes a household that someone is just joining', async () => {
    const { db } = prepared;
    const password = randomBytes(16).toString('hex');
    assertHex(password);
    await db.admin.unsafe(`create role second_person login password '${password}' in role authenticated`);
    const second = postgres(db.url('second_person', password), { max: 1, onnotice: () => {} });
    const untilSomeoneWaits = async (tx: Tx) => {
      while ((await tx`select 1 from pg_locks where not granted`).length === 0) await new Promise((resolve) => setTimeout(resolve, 20));
    };
    try {
      await db.admin`update private.settings set signup_open = true`;
      const nina = await db.admin.begin((tx) => signUp(tx, 'nina@example.test'));

      // Nina is first: Bob is no longer alone.
      const token = await db.admin.begin((tx) => invite(tx, BOB));
      let deleting: Promise<string> | undefined;
      await second.begin(async (tx) => {
        await as(tx, nina, ACCEPT, [token]);
        deleting = db.admin.begin((other) => refused(other, BOB, DELETE_ACCOUNT)) as Promise<string>;
        await untilSomeoneWaits(tx);
      });
      expect(await deleting).toBe("22023: You're not the only one in this household");
      expect(await db.admin.begin((tx) => householdOf(tx, nina))).toBe(OTHER);

      // Bob is first: there is nothing left to join.
      await db.admin.begin((tx) => as(tx, nina, 'select public.leave_household()'));
      const late = await db.admin.begin((tx) => invite(tx, BOB));
      let joining: Promise<string> | undefined;
      await db.admin.begin(async (tx) => {
        await as(tx, BOB, DELETE_ACCOUNT);
        joining = second.begin((other) => refused(other, nina, ACCEPT, [late])) as Promise<string>;
        await untilSomeoneWaits(tx);
      });
      expect(await joining).toBe(GONE);
      expect(await db.admin.begin((tx) => ids(tx, 'public.groups'))).toEqual([FAMILY]);
      expect(await db.admin.begin((tx) => householdOf(tx, nina))).toBeNull();
    } finally {
      await second.end({ timeout: 5 });
    }
  });
});
