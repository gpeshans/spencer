import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ALICE, BOB, FAMILY, OTHER, prepareDatabase, type PreparedDatabase } from './fixtures';
import { dockerAvailable } from './harness';

/**
 * Migration 0013: invite links, removing, leaving and handing over. Alice owns
 * Family and Bob owns the other household. Sign-up stays closed unless a test
 * opens it.
 */

class Rollback extends Error {}
type Tx = postgres.TransactionSql;

describe.skipIf(!dockerAvailable())('migration 0013: invites and members', () => {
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

  const ACCEPT = 'select public.accept_invite($1)';
  const LEAVE = 'select public.leave_household()';
  const REMOVE = 'select public.remove_member($1)';
  const HAND_OVER = 'select public.hand_over_household($1)';
  const GONE = 'P0002: This invite link no longer works. Ask for a new one.';
  const NOT_YOURS = '42501: Not authorized';

  const signUp = async (tx: Tx, email: string) => {
    const id = randomUUID();
    await tx`insert into auth.users (id, email, raw_user_meta_data) values (${id}, ${email}, ${tx.json({ full_name: 'Nina' })})`;
    return id;
  };
  const invite = async (tx: Tx, owner = ALICE) =>
    (await as(tx, owner, 'select public.create_invite() as token'))[0]!.token as string;
  /** Signs up with an invite and joins. */
  const join = async (tx: Tx, email: string, owner = ALICE) => {
    const token = await invite(tx, owner);
    const id = await signUp(tx, email);
    await as(tx, id, ACCEPT, [token]);
    return id;
  };
  const status = async (tx: Tx, user: string) => (await as(tx, user, 'select public.finish_sign_in() as s'))[0]!.s;
  const householdOf = async (tx: Tx, user: string) => (await as(tx, user, 'select id from public.groups'))[0]?.id ?? null;
  const ownerOf = async (tx: Tx, household: string) =>
    (await tx`select owner_id from public.groups where id = ${household}`)[0]!.owner_id;

  it('lets the invited person see the name, then join, while sign-up is closed', async () => {
    await rolledBack(async (tx) => {
      await expect(tx.savepoint((sp) => signUp(sp as Tx, 'nina@example.test'))).rejects.toMatchObject({ code: '23514' });

      const token = await invite(tx);
      expect(token).toMatch(/^[0-9a-f]{64}$/);
      const [{ name }] = (await tx`select name from public.groups where id = ${FAMILY}`) as unknown as [{ name: string }];
      expect(await as(tx, null, 'select * from public.invite_household($1)', [token])).toEqual([{ id: FAMILY, name }]);

      const nina = await signUp(tx, 'Nina@example.test');
      // Having the account is not enough: nothing to see until they accept.
      expect(await status(tx, nina)).toBe('refused');
      for (const table of ['groups', 'profiles', 'spendings', 'income']) {
        expect(await as(tx, nina, `select * from public.${table}`), table).toEqual([]);
      }

      await as(tx, nina, ACCEPT, [token]);
      expect(await status(tx, nina)).toBe('member');
      expect(await householdOf(tx, nina)).toBe(FAMILY);
      expect(await ownerOf(tx, FAMILY)).toBe(ALICE);
      expect((await as(tx, nina, 'select id from public.spendings')).length).toBeGreaterThan(0);
      expect(await as(tx, nina, 'select id from public.spendings where group_id <> $1', [FAMILY])).toEqual([]);
      expect(await as(tx, nina, 'select public.is_admin() as admin')).toEqual([{ admin: false }]);
    });
  });

  it('makes each link work once, for 7 days, and until it is cancelled', async () => {
    await rolledBack(async (tx) => {
      const used = await invite(tx);
      const nina = await signUp(tx, 'nina@example.test');
      const omar = await signUp(tx, 'omar@example.test');
      await as(tx, nina, ACCEPT, [used]);
      expect(await refused(tx, omar, ACCEPT, [used])).toBe(GONE);

      const [stored] = await tx`select 1 from private.invites`;
      expect(stored).toBeUndefined();

      const expired = await invite(tx);
      const [life] = await tx`select expires_at - created_at = interval '7 days' as week from private.invites`;
      expect(life!.week).toBe(true);
      await tx`update private.invites set expires_at = now() - interval '1 second'`;
      expect(await refused(tx, omar, ACCEPT, [expired])).toBe(GONE);
      expect(await as(tx, omar, 'select * from public.invite_household($1)', [expired])).toEqual([]);
      expect(await as(tx, ALICE, 'select id from public.open_invites()')).toEqual([]);

      const cancelled = await invite(tx);
      const [open] = await as(tx, ALICE, 'select id from public.open_invites()');
      await as(tx, BOB, 'select public.cancel_invite($1)', [open!.id as string]);
      expect(await as(tx, ALICE, 'select id from public.open_invites()')).toHaveLength(1);
      await as(tx, ALICE, 'select public.cancel_invite($1)', [open!.id as string]);
      expect(await refused(tx, omar, ACCEPT, [cancelled])).toBe(GONE);

      for (const wrong of ['', 'x', '0'.repeat(64)]) expect(await refused(tx, omar, ACCEPT, [wrong])).toBe(GONE);
      expect(await refused(tx, omar, ACCEPT, [null])).toBe(GONE);
      expect(await householdOf(tx, omar)).toBeNull();
    });
  });

  it('stores no usable token, and hides the table', async () => {
    await rolledBack(async (tx) => {
      const token = await invite(tx);
      const [row] = await tx`select i::text as row from private.invites i`;
      expect(row!.row).not.toContain(token);
      expect(await refused(tx, ALICE, 'select * from private.invites')).toMatch(/^42501/);
    });
  });

  it('keeps someone in one household at a time', async () => {
    await rolledBack(async (tx) => {
      const token = await invite(tx);
      expect(await refused(tx, BOB, ACCEPT, [token])).toBe('23505: You already belong to another household');
      expect(await householdOf(tx, BOB)).toBe(OTHER);
      // Someone who is already in it doesn't use the link up.
      await as(tx, ALICE, ACCEPT, [token]);
      expect(await as(tx, ALICE, 'select id from public.open_invites()')).toHaveLength(1);
    });
  });

  it('refuses everyone but the owner', async () => {
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      const calls: [string, (string | null)[]][] = [
        ['select public.create_invite()', []],
        ['select * from public.open_invites()', []],
        ['select public.cancel_invite($1)', [randomUUID()]],
        [REMOVE, [ALICE]],
        [HAND_OVER, [nina]],
      ];
      for (const [statement, params] of calls) {
        expect(await refused(tx, nina, statement, params), statement).toBe(NOT_YOURS);
        expect(await refused(tx, null, statement, params), statement).toMatch(/^42501: permission denied/);
      }
      expect(await refused(tx, null, LEAVE)).toMatch(/^42501: permission denied/);
      expect(await refused(tx, null, ACCEPT, ['x'])).toMatch(/^42501: permission denied/);

      // Another household's owner can't reach into this one.
      expect(await refused(tx, BOB, REMOVE, [nina])).toBe("P0002: They aren't in your household");
      expect(await refused(tx, BOB, HAND_OVER, [nina])).toBe("P0002: They aren't in your household");
      expect(await refused(tx, nina, 'update public.profiles set group_id = $1', [OTHER])).toMatch(/^42501/);
    });
  });

  it('limits the open links of a household', async () => {
    await rolledBack(async (tx) => {
      for (let i = 0; i < 10; i++) await invite(tx);
      expect(await refused(tx, ALICE, 'select public.create_invite()')).toContain('10 open invite links');
      await tx`update private.invites set expires_at = now() where id = (select id from private.invites limit 1)`;
      expect(await refused(tx, ALICE, 'select public.create_invite()')).toBe('allowed');
    });
  });

  it('removes someone at once, keeps what they recorded, and voids the open links', async () => {
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      const [recorded] = await as(tx, nina, `insert into public.spendings (amount, category) values (5, 'groceries') returning id`);
      const kept = await invite(tx);

      expect(await refused(tx, ALICE, REMOVE, [ALICE])).toBe("22023: You can't remove yourself");
      await as(tx, ALICE, REMOVE, [nina]);

      expect(await status(tx, nina)).toBe('refused');
      expect(await as(tx, nina, 'select id from public.spendings')).toEqual([]);
      expect(await as(tx, nina, 'select id from public.profiles')).toEqual([]);
      expect(await as(tx, ALICE, 'select user_id from public.spendings where id = $1', [recorded!.id as string])).toEqual([{ user_id: nina }]);
      // The household no longer sees their name.
      expect(await as(tx, ALICE, 'select id from public.profiles')).toEqual([{ id: ALICE }]);
      expect(await refused(tx, nina, ACCEPT, [kept])).toBe(GONE);

      // Someone invited again gets back what they recorded.
      const again = await invite(tx);
      await as(tx, nina, ACCEPT, [again]);
      expect(await as(tx, ALICE, 'select display_name from public.profiles where id = $1', [nina])).toEqual([{ display_name: 'Nina' }]);
    });
  });

  it('protects admins, who would lose the admin screen', async () => {
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      await tx`update public.allowed_emails set is_admin = true where email = 'nina@example.test'`;
      expect(await refused(tx, ALICE, REMOVE, [nina])).toBe("22023: You can't remove an admin");
      expect(await refused(tx, nina, LEAVE)).toBe("22023: An admin can't leave their household");
      expect(await householdOf(tx, nina)).toBe(FAMILY);
    });
  });

  it('lets people leave, and join or start another household', async () => {
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      await as(tx, nina, `insert into public.spendings (amount, category) values (5, 'groceries')`);
      await as(tx, nina, LEAVE);
      expect(await householdOf(tx, nina)).toBeNull();
      expect(await refused(tx, nina, LEAVE)).toBe(NOT_YOURS);

      await as(tx, nina, ACCEPT, [await invite(tx, BOB)]);
      expect(await householdOf(tx, nina)).toBe(OTHER);
      // Their old spendings stayed behind.
      expect(await as(tx, nina, 'select id from public.spendings where user_id = $1', [nina])).toEqual([]);
      expect(await as(tx, ALICE, 'select id from public.spendings where user_id = $1', [nina])).toHaveLength(1);
      expect(await as(tx, ALICE, 'select id from public.profiles')).toEqual([{ id: ALICE }]);

      await as(tx, nina, LEAVE);
      await tx`update private.settings set signup_open = true`;
      expect(await status(tx, nina)).toBe('setup');
      await as(tx, nina, `select public.create_household('The Novaks', 'EUR', 'de-DE', 'Europe/Berlin')`);
      const own = (await householdOf(tx, nina)) as string;
      expect([FAMILY, OTHER]).not.toContain(own);
      expect(await ownerOf(tx, own)).toBe(nina);
    });
  });

  it('never leaves a household without an owner', async () => {
    await rolledBack(async (tx) => {
      expect(await refused(tx, ALICE, LEAVE)).toBe("22023: You're the only one in this household");
      const nina = await join(tx, 'nina@example.test');
      expect(await refused(tx, ALICE, LEAVE)).toBe('22023: Hand the household over to someone else first');
      expect(await refused(tx, ALICE, HAND_OVER, [BOB])).toBe("P0002: They aren't in your household");

      await as(tx, ALICE, HAND_OVER, [nina]);
      expect(await ownerOf(tx, FAMILY)).toBe(nina);
      expect(await refused(tx, ALICE, 'select public.create_invite()')).toBe(NOT_YOURS);
      await as(tx, ALICE, LEAVE);
      expect(await householdOf(tx, ALICE)).toBeNull();
      expect(await ownerOf(tx, FAMILY)).toBe(nina);
    });
  });

  it('lets an admin put someone who left in any household', async () => {
    await rolledBack(async (tx) => {
      await tx`update public.allowed_emails set is_admin = true where email = 'alice@example.test'`;
      const nina = await join(tx, 'nina@example.test');
      await as(tx, nina, LEAVE);
      await as(tx, ALICE, 'select public.admin_add_person($1, $2)', [OTHER, 'nina@example.test']);
      expect(await householdOf(tx, nina)).toBe(OTHER);
    });
  });

  it('keeps the reporting view private when it redefines it', async () => {
    await rolledBack(async (tx) => {
      const options = await tx`select reloptions from pg_class where oid = 'reporting.spendings'::regclass`;
      expect(options[0]!.reloptions).toEqual(['security_invoker=true']);
      const [grants] = await tx`select has_table_privilege('reports_reader', 'reporting.spendings', 'select') as reader,
        has_table_privilege('authenticated', 'reporting.spendings', 'select') as api`;
      expect(grants).toEqual({ reader: true, api: false });
    });
  });

  it('upgrades: people who were removed before it leave their household; everyone else stays', async () => {
    const migration = readFileSync(new URL('../../supabase/migrations/0013_invites_and_members.sql', import.meta.url), 'utf8');
    await rolledBack(async (tx) => {
      const nina = await join(tx, 'nina@example.test');
      await tx`alter table public.allowed_emails disable trigger allowed_emails_owner`;
      await tx`delete from public.allowed_emails where email = 'nina@example.test'`;
      await tx`alter table public.allowed_emails enable trigger allowed_emails_owner`;
      await tx.unsafe(migration);
      const rows = await tx`select id, group_id from public.profiles`;
      expect(Object.fromEntries(rows.map((r) => [r.id, r.group_id]))).toEqual({ [ALICE]: FAMILY, [BOB]: OTHER, [nina]: null });
    });
  });
});
