import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ALICE, BOB, FAMILY, OTHER, prepareDatabase, type PreparedDatabase } from './fixtures';
import { dockerAvailable } from './harness';

/**
 * Migration 0012: once an admin opens sign-up, anyone can start a household of
 * their own and nothing else. Alice is made the admin here.
 */

class Rollback extends Error {}
type Tx = postgres.TransactionSql;

describe.skipIf(!dockerAvailable())('migration 0012: self-service households', () => {
  let prepared: PreparedDatabase;

  beforeAll(async () => {
    prepared = await prepareDatabase();
    await prepared.db.admin`update public.allowed_emails set is_admin = true where email = 'alice@example.test'`;
  }, 240_000);

  afterAll(async () => {
    await prepared?.db.stop();
  });

  /** Runs in a transaction that is always rolled back. */
  async function rolledBack(run: (tx: Tx) => Promise<void>): Promise<void> {
    await prepared.db.admin
      .begin(async (tx) => {
        await run(tx);
        throw new Rollback();
      })
      .catch((error: unknown) => {
        if (!(error instanceof Rollback)) throw error;
      });
  }

  /** One statement as a signed-in user (or signed out), the way the Data API runs it. */
  const as = (tx: Tx, user: string | null, statement: string, params: (string | null)[] = []) =>
    tx.savepoint(async (sp) => {
      await sp`select set_config('request.jwt.claims', ${JSON.stringify(user ? { sub: user } : {})}, true)`;
      await sp.unsafe(`set local role ${user ? 'authenticated' : 'anon'}`);
      const rows = await sp.unsafe(statement, params);
      await sp.unsafe('reset role');
      return rows as unknown as Record<string, unknown>[];
    });

  const refused = (tx: Tx, user: string | null, statement: string, params: (string | null)[] = []) =>
    as(tx, user, statement, params).then(
      () => 'allowed',
      (error: { code?: string; message: string }) => `${error.code}: ${error.message}`,
    );

  const CREATE = 'select public.create_household($1, $2, $3, $4) as id';
  const SAVE = 'select public.owner_save_household($1, $2, $3, $4)';
  const SETTINGS = [' The Novaks ', 'GBP', 'en-GB', 'Europe/London'];

  const openSignup = (tx: Tx) => as(tx, ALICE, 'select public.admin_set_signup_open(true)');
  const signUp = async (tx: Tx, email: string | null) => {
    const id = randomUUID();
    await tx`insert into auth.users (id, email, raw_user_meta_data) values (${id}, ${email}, ${tx.json({ full_name: 'Nina' })})`;
    return id;
  };
  const status = async (tx: Tx, user: string) => (await as(tx, user, 'select public.finish_sign_in() as s'))[0]!.s;
  const ownerOf = async (tx: Tx, household: string) =>
    (await tx`select owner_id from public.groups where id = ${household}`)[0]!.owner_id;

  it('starts closed, and only an admin can open it', async () => {
    await rolledBack(async (tx) => {
      expect(await as(tx, null, 'select public.signup_open() as open')).toEqual([{ open: false }]);
      await expect(tx.savepoint((sp) => signUp(sp as Tx, 'nina@example.test'))).rejects.toMatchObject({ code: '23514' });

      const open = 'select public.admin_set_signup_open(true)';
      expect(await refused(tx, BOB, open)).toBe('42501: Not authorized');
      expect(await refused(tx, null, open)).toMatch(/^42501: permission denied/);
      expect(await refused(tx, BOB, 'update private.settings set signup_open = true')).toMatch(/^42501/);

      await openSignup(tx);
      expect(await as(tx, null, 'select public.signup_open() as open')).toEqual([{ open: true }]);
      // Still no account without an address.
      await expect(tx.savepoint((sp) => signUp(sp as Tx, null))).rejects.toMatchObject({ code: '23514' });
    });
  });

  it('shows and lets a new account do nothing before it has a household', async () => {
    await rolledBack(async (tx) => {
      await openSignup(tx);
      const nina = await signUp(tx, 'nina@example.test');
      expect(await status(tx, nina)).toBe('setup');
      for (const table of ['groups', 'profiles', 'spendings', 'income', 'categories', 'bucket_targets', 'report_runs']) {
        expect(await as(tx, nina, `select * from public.${table}`), table).toEqual([]);
      }
      expect(await refused(tx, nina, `insert into public.spendings (amount, category) values (5, 'groceries')`)).not.toBe('allowed');
      expect(
        await refused(tx, nina, `insert into public.spendings (group_id, amount, category) values ($1, 5, 'groceries')`, [FAMILY]),
      ).not.toBe('allowed');
      expect(await refused(tx, nina, 'insert into public.profiles (id, group_id) values ($1, $2)', [nina, FAMILY])).toMatch(/^42501/);
      expect(await refused(tx, nina, SAVE, SETTINGS)).toBe('42501: Not authorized');
      expect(await refused(tx, nina, 'select private.create_profile($1, $2)', [nina, FAMILY])).toMatch(/^42501/);
    });
  });

  it('gives them a household of their own, once', async () => {
    await rolledBack(async (tx) => {
      await openSignup(tx);
      const nina = await signUp(tx, 'Nina@example.test');
      const [created] = await as(tx, nina, CREATE, SETTINGS);
      const household = created!.id as string;

      expect(await status(tx, nina)).toBe('member');
      expect(await as(tx, nina, 'select id, name, currency, locale, time_zone, owner_id from public.groups')).toEqual([
        { id: household, name: 'The Novaks', currency: 'GBP', locale: 'en-GB', time_zone: 'Europe/London', owner_id: nina },
      ]);
      expect(await as(tx, nina, 'select id, display_name from public.profiles')).toEqual([{ id: nina, display_name: 'Nina' }]);
      const [defaults] = await as(
        tx,
        nina,
        `select (select count(*) from public.spendings)::int as spendings, (select count(*) from public.categories)::int as categories,
           (select sum(target_pct) from public.bucket_targets)::int as targets`,
      );
      expect(defaults).toEqual({ spendings: 0, categories: 19, targets: 100 });

      await as(tx, nina, `insert into public.spendings (amount, category) values (5, 'groceries')`);
      expect(await as(tx, ALICE, 'select id from public.spendings where group_id <> $1', [FAMILY])).toEqual([]);

      expect(await refused(tx, nina, CREATE, SETTINGS)).toBe('23505: You already have a household');
      expect(await as(tx, nina, 'select public.is_admin() as admin')).toEqual([{ admin: false }]);
    });
  });

  it('lets no one else create one', async () => {
    await rolledBack(async (tx) => {
      await openSignup(tx);
      expect(await refused(tx, null, CREATE, SETTINGS)).toMatch(/^42501: permission denied/);
      expect(await refused(tx, ALICE, CREATE, SETTINGS)).toBe('23505: You already have a household');

      // Someone who was removed can start their own, but not get back into the old one (0013).
      await tx`delete from public.allowed_emails where email = 'bob@example.test'`;
      expect(await status(tx, BOB)).toBe('setup');
      const [own] = await as(tx, BOB, CREATE, SETTINGS);
      expect(await as(tx, BOB, 'select id from public.groups')).toEqual([{ id: own!.id }]);
      expect(await as(tx, BOB, 'select id from public.spendings')).toEqual([]);

      // Nor can an account left over from before sign-up closed again.
      const nina = await signUp(tx, 'nina@example.test');
      await as(tx, ALICE, 'select public.admin_set_signup_open(false)');
      expect(await status(tx, nina)).toBe('refused');
      expect(await refused(tx, nina, CREATE, SETTINGS)).toBe('42501: Not authorized');
    });
  });

  it('adds an account to the household that listed it after it was created', async () => {
    await rolledBack(async (tx) => {
      await openSignup(tx);
      const nina = await signUp(tx, 'nina@example.test');
      await as(tx, ALICE, 'select public.admin_add_person($1, $2)', [OTHER, 'nina@example.test']);
      expect(await status(tx, nina)).toBe('member');
      expect(await as(tx, nina, 'select id from public.groups')).toEqual([{ id: OTHER }]);
    });
  });

  it('lets only the owner change the settings, of their own household', async () => {
    await rolledBack(async (tx) => {
      await tx`insert into public.allowed_emails (email, group_id) values ('partner@example.test', ${FAMILY})`;
      const partner = await signUp(tx, 'partner@example.test');
      expect(await refused(tx, partner, SAVE, SETTINGS)).toBe('42501: Not authorized');

      await as(tx, ALICE, SAVE, SETTINGS);
      const names = await tx`select id, name, currency from public.groups order by name`;
      expect([...names]).toEqual([
        { id: OTHER, name: 'Other household', currency: 'EUR' },
        { id: FAMILY, name: 'The Novaks', currency: 'GBP' },
      ]);
      expect(await refused(tx, partner, 'update public.groups set owner_id = $1', [partner])).toMatch(/^42501/);
    });
  });

  it('refuses bad settings, and leaves nothing behind', async () => {
    await rolledBack(async (tx) => {
      await openSignup(tx);
      const nina = await signUp(tx, 'nina@example.test');
      const bad: [string[], string][] = [
        [['X', 'EUR', 'de-DE', 'Mars/Base'], 'Unknown time zone'],
        [['X', 'euro', 'de-DE', 'Europe/Berlin'], 'groups_currency_code'],
        [['X', 'EUR', 'x"y', 'Europe/Berlin'], 'groups_locale_tag'],
        [['  ', 'EUR', 'de-DE', 'Europe/Berlin'], 'groups_name_len'],
      ];
      for (const [settings, problem] of bad) {
        expect(await refused(tx, nina, CREATE, settings)).toContain(problem);
        expect(await refused(tx, ALICE, SAVE, settings)).toContain(problem);
      }
      expect(await status(tx, nina)).toBe('setup');
      expect(await tx`select 1 from public.groups`).toHaveLength(2);
    });
  });

  it('always has a current member as the owner', async () => {
    await rolledBack(async (tx) => {
      expect(await ownerOf(tx, FAMILY)).toBe(ALICE);
      await tx`insert into public.allowed_emails (email, group_id) values ('partner@example.test', ${FAMILY})`;
      const partner = await signUp(tx, 'partner@example.test');
      expect(await ownerOf(tx, FAMILY)).toBe(ALICE);

      await tx`delete from public.allowed_emails where email = 'alice@example.test'`;
      expect(await ownerOf(tx, FAMILY)).toBe(partner);
      await tx`delete from public.allowed_emails where email = 'partner@example.test'`;
      expect(await ownerOf(tx, FAMILY)).toBeNull();
      await tx`insert into public.allowed_emails (email, group_id) values ('Alice@example.test', ${FAMILY})`;
      expect(await ownerOf(tx, FAMILY)).toBe(ALICE);
    });
  });

  it('makes the first person to join an admin-made household its owner', async () => {
    await rolledBack(async (tx) => {
      const [created] = await as(tx, ALICE, 'select public.admin_save_household(null, $1, $2, $3, $4) as id', SETTINGS);
      const household = created!.id as string;
      expect(await ownerOf(tx, household)).toBeNull();
      await as(tx, ALICE, 'select public.admin_add_person($1, $2)', [household, 'nina@example.test']);
      const nina = await signUp(tx, 'nina@example.test');
      expect(await ownerOf(tx, household)).toBe(nina);
    });
  });

  it('upgrades existing households: their admin, or first member, owns them; sign-up stays as set', async () => {
    const migration = readFileSync(
      new URL('../../supabase/migrations/0012_self_service_households.sql', import.meta.url),
      'utf8',
    );
    await rolledBack(async (tx) => {
      // An older member than the admin.
      await tx`insert into public.allowed_emails (email, group_id) values ('partner@example.test', ${FAMILY})`;
      const partner = await signUp(tx, 'partner@example.test');
      await tx`update public.profiles set created_at = '2020-01-01' where id = ${partner}`;
      await tx`alter table public.groups drop column owner_id`;
      await tx`delete from private.settings`;
      await tx.unsafe(migration);
      expect(await ownerOf(tx, FAMILY)).toBe(ALICE);
      expect(await ownerOf(tx, OTHER)).toBe(BOB);
      expect(await as(tx, null, 'select public.signup_open() as open')).toEqual([{ open: false }]);

      await openSignup(tx);
      await tx.unsafe(migration);
      expect(await as(tx, null, 'select public.signup_open() as open')).toEqual([{ open: true }]);
    });
  });
});
