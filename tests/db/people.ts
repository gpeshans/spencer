import { randomUUID } from 'node:crypto';

import type postgres from 'postgres';

import { ALICE, type PreparedDatabase } from './fixtures';

/** What the tests about people and households share: signing people up, and acting as one of them. */

export type Tx = postgres.TransactionSql;
type Params = (string | null)[];

class Rollback extends Error {}

/** Runs in a transaction that is always rolled back. */
export async function inRollback<T>({ db }: PreparedDatabase, run: (tx: Tx) => Promise<T>): Promise<T> {
  let result: T | undefined;
  await db.admin
    .begin(async (tx) => {
      result = await run(tx);
      throw new Rollback();
    })
    .catch((error: unknown) => {
      if (!(error instanceof Rollback)) throw error;
    });
  return result as T;
}

/** One statement as a signed-in user (or signed out), the way the Data API runs it. */
export const as = (tx: Tx, user: string | null, statement: string, params: Params = []) =>
  tx.savepoint(async (sp) => {
    await sp`select set_config('request.jwt.claims', ${JSON.stringify(user ? { sub: user } : {})}, true)`;
    await sp.unsafe(`set local role ${user ? 'authenticated' : 'anon'}`);
    const rows = await sp.unsafe(statement, params);
    await sp.unsafe('reset role');
    return rows as unknown as Record<string, unknown>[];
  });

/** Why the database refuses a statement, or 'allowed'. */
export const refused = (tx: Tx, user: string | null, statement: string, params: Params = []) =>
  as(tx, user, statement, params).then(
    () => 'allowed',
    (error: { code?: string; message: string }) => `${error.code}: ${error.message}`,
  );

export const ACCEPT = 'select public.accept_invite($1)';
export const NOT_YOURS = '42501: Not authorized';
export const GONE = 'P0002: This invite link no longer works. Ask for a new one.';

/** The buckets' names from before migration 0019, for a test that runs an older migration. */
export const oldBucketNames = async (tx: Tx) => {
  await tx`alter type public.bucket rename value 'savings' to 'emergency'`;
  await tx`alter type public.bucket rename value 'investments' to 'savings'`;
};

export const signUp = async (tx: Tx, email: string | null) => {
  const id = randomUUID();
  await tx`insert into auth.users (id, email, raw_user_meta_data) values (${id}, ${email}, ${tx.json({ full_name: 'Nina' })})`;
  return id;
};

/** What the app finds out about someone as they sign in: 'member', 'setup' or 'refused'. */
export const status = async (tx: Tx, user: string) => (await as(tx, user, 'select public.finish_sign_in() as s'))[0]!.s;

export const householdOf = async (tx: Tx, user: string) => (await as(tx, user, 'select id from public.groups'))[0]?.id ?? null;

export const ownerOf = async (tx: Tx, household: string) =>
  (await tx`select owner_id from public.groups where id = ${household}`)[0]!.owner_id;

export const invite = async (tx: Tx, owner = ALICE) =>
  (await as(tx, owner, 'select public.create_invite() as token'))[0]!.token as string;

/** Signs up with an invite and joins. */
export const join = async (tx: Tx, email: string, owner = ALICE) => {
  const token = await invite(tx, owner);
  const id = await signUp(tx, email);
  await as(tx, id, ACCEPT, [token]);
  return id;
};
