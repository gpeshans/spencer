import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ALICE, FAMILY, prepareDatabase, type PreparedDatabase } from './fixtures';
import { dockerAvailable } from './harness';

describe.skipIf(!dockerAvailable())('migration 0015: amounts with three decimals', () => {
  let prepared: PreparedDatabase;
  const rows = async (statement: string) => (await prepared.db.admin.unsafe(statement)) as unknown as Record<string, unknown>[];

  beforeAll(async () => {
    prepared = await prepareDatabase();
  }, 240_000);

  afterAll(async () => {
    await prepared?.db.stop();
  });

  it('keeps a thousandth, up to a trillion', async () => {
    const amounts = ['1.235', '999999999999.999'];
    for (const amount of amounts) {
      await prepared.db.admin`
        insert into public.spendings (group_id, user_id, description, amount, category, spent_on)
        values (${FAMILY}, ${ALICE}, 'Dinars', ${amount}, 'groceries', '2025-01-31')`;
    }
    await prepared.db.admin`
      insert into public.income (group_id, category, amount, effective_from) values (${FAMILY}, 'bonus', 750.125, '2025-01-01')`;
    const stored = await rows("select amount from public.spendings where description = 'Dinars' order by amount");
    expect(stored.map(({ amount }) => amount)).toEqual(amounts);
    expect(await rows("select amount from public.income where category = 'bonus'")).toEqual([{ amount: '750.125' }]);
  });

  it('can run again without changing an amount, or who can read the reports’ views', async () => {
    const amounts = 'select id, amount from public.spendings union all select id, amount from public.income order by id';
    const views = `
      select c.oid::regclass::text as name, pg_get_viewdef(c.oid) as definition, c.reloptions, c.relacl::text, obj_description(c.oid) as comment
      from pg_class c where c.relnamespace = 'reporting'::regnamespace order by 1`;
    const before = [await rows(amounts), await rows(views)];
    await prepared.db.admin.begin(async (tx) => {
      await tx`set local role postgres`;
      // 0019 changes the same view after it.
      for (const name of ['0015_three_decimals', '0019_bucket_names']) {
        await tx.unsafe(readFileSync(path.resolve(`supabase/migrations/${name}.sql`), 'utf8'));
      }
    });
    expect([await rows(amounts), await rows(views)]).toEqual(before);
    for (const view of ['reporting.spendings', 'reporting.monthly_income']) {
      expect(await rows(`
        select has_table_privilege('reports_reader', '${view}', 'select') as reader,
               has_table_privilege('authenticated', '${view}', 'select') as authenticated,
               has_table_privilege('anon', '${view}', 'select') as anon,
               has_table_privilege('reports_reader', '${view}', 'insert, update, delete') as writer`,
      )).toEqual([{ reader: true, authenticated: false, anon: false, writer: false }]);
    }
  });
});
