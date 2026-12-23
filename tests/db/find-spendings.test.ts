import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ALICE, BOB, FAMILY, OTHER, prepareDatabase, type PreparedDatabase } from './fixtures';
import { dockerAvailable } from './harness';

/** Migration 0014: what the Spendings page finds, and what it adds up to. */

const CARLA = randomUUID();
/** Recorded something, then left the household. */
const DAN = randomUUID();
const NOBODY = randomUUID();

type Filters = Partial<
  Record<'search' | 'first_day' | 'last_day' | 'category_keys' | 'member' | 'former_members' | 'min_amount' | 'max_amount', string>
>;

/** The fixture's own spendings are from this year. */
const IN_2025: Filters = { first_day: '2025-01-01', last_day: '2025-12-31' };

describe.skipIf(!dockerAvailable())('migration 0014: finding spendings', () => {
  let prepared: PreparedDatabase;

  beforeAll(async () => {
    prepared = await prepareDatabase();
    const sql = prepared.db.admin;
    for (const [id, email] of [[CARLA, 'carla@example.test'], [DAN, 'dan@example.test']] as const) {
      await sql`insert into public.allowed_emails (email) values (${email})`;
      await sql`insert into auth.users (id, email, raw_user_meta_data) values (${id}, ${email}, ${sql.json({})})`;
    }
    await sql`
      insert into public.spendings (group_id, user_id, description, amount, category, spent_on)
      values (${FAMILY}, ${ALICE}, 'Леб и млеко', 5.00, 'groceries', '2025-01-31'),
             (${FAMILY}, ${CARLA}, 'Shoes, 50% off', 40.00, 'shopping', '2025-02-01'),
             (${FAMILY}, ${DAN}, 'Bike', 120.00, 'transport', '2025-02-15'),
             (${FAMILY}, ${ALICE}, 'shoe_laces', 4.50, 'shopping', '2025-02-28'),
             (${FAMILY}, ${CARLA}, '', 62.10, 'dining', '2025-03-01'),
             (${OTHER}, ${BOB}, 'Shoes', 33.00, 'groceries', '2025-02-10')`;
    await sql`delete from public.allowed_emails where email = 'dan@example.test'`;
    await sql`update public.profiles set group_id = null where id = ${DAN}`;
  }, 240_000);

  afterAll(async () => {
    await prepared?.db.stop();
  });

  /** One statement as a signed-in user (or signed out), the way the Data API runs it. */
  const as = (user: string | null, statement: string) =>
    prepared.db.admin.begin(async (tx) => {
      await tx`select set_config('request.jwt.claims', ${JSON.stringify(user ? { sub: user } : {})}, true)`;
      await tx.unsafe(`set local role ${user ? 'authenticated' : 'anon'}`);
      return (await tx.unsafe(statement)) as unknown as Record<string, unknown>[];
    });
  const args = (filters: Filters) =>
    Object.entries(filters)
      .map(([name, value]) => `${name} => '${value}'`)
      .join(', ');
  const find = async (filters: Filters, user = ALICE) =>
    (await as(user, `select description from public.find_spendings(${args(filters)}) order by spent_on, amount`)).map(
      (row) => row.description,
    );
  const sum = async (filters: Filters, user = ALICE) =>
    (await as(user, `select count, total from public.sum_spendings(${args(filters)})`))[0];

  it('finds everything of the household without a filter, and nothing of another', async () => {
    expect(await find({})).toEqual(['Леб и млеко', 'Shoes, 50% off', 'Bike', 'shoe_laces', '', 'Coffee beans', 'Train ticket']);
    expect(await find({}, BOB)).toEqual(['Shoes', 'Bread']);
  });

  it.each<[string, Filters, string[]]>([
    ['part of a note, in any case', { search: 'SHOE' }, ['Shoes, 50% off', 'shoe_laces']],
    ['a note in Cyrillic, in any case', { search: 'МЛЕКО' }, ['Леб и млеко']],
    ['a percent sign as it is', { search: '50%' }, ['Shoes, 50% off']],
    ['an underscore as it is', { search: 'e_l' }, ['shoe_laces']],
    ['both days of a range', { first_day: '2025-02-01', last_day: '2025-02-28' }, ['Shoes, 50% off', 'Bike', 'shoe_laces']],
    ['from a day on', { first_day: '2025-02-28', last_day: '2025-12-31' }, ['shoe_laces', '']],
    ['until a day', { last_day: '2025-02-01' }, ['Леб и млеко', 'Shoes, 50% off']],
    ['any of several categories', { ...IN_2025, category_keys: '{groceries,dining}' }, ['Леб и млеко', '']],
    ['what one person recorded', { ...IN_2025, member: CARLA }, ['Shoes, 50% off', '']],
    ['what people who left recorded', { ...IN_2025, former_members: 'true' }, ['Bike']],
    ['both ends of an amount range', { ...IN_2025, min_amount: '5', max_amount: '40' }, ['Леб и млеко', 'Shoes, 50% off']],
    ['only what passes every filter', { search: 'shoe', category_keys: '{shopping}', member: ALICE, max_amount: '10' }, ['shoe_laces']],
    ['nothing, when nothing passes', { search: 'shoe', min_amount: '1000' }, []],
  ])('finds %s', async (_, filters, found) => {
    expect(await find(filters)).toEqual(found);
  });

  it('counts and adds up exactly what it finds', async () => {
    expect(await sum(IN_2025)).toEqual({ count: '5', total: '231.600' });
    expect(await sum({ ...IN_2025, former_members: 'true' })).toEqual({ count: '1', total: '120.000' });
    expect(await sum({ search: 'nothing like it' })).toEqual({ count: '0', total: '0' });
  });

  it("can't be aimed at another household or used without one", async () => {
    expect(await find({ member: BOB })).toEqual([]);
    expect(await sum({ member: BOB })).toEqual({ count: '0', total: '0' });
    // Dan left; this account never joined.
    expect(await find({}, DAN)).toEqual([]);
    expect(await find({}, NOBODY)).toEqual([]);
  });

  it('is not for visitors who are signed out', async () => {
    for (const name of ['find_spendings', 'sum_spendings']) {
      await expect(as(null, `select * from public.${name}()`)).rejects.toMatchObject({ code: '42501' });
    }
  });
});
