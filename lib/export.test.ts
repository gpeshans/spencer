import { strFromU8, unzipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { todayISO } from '@/lib/format';
import { XLSX_TYPE } from '@/lib/xlsx';

/** The export addresses end to end. Only the session and the database are stand-ins. */

type Row = Record<string, unknown>;
type Answer = { data: Row[] | null; error: { code: string; message: string } | null };

const session = vi.hoisted(() => ({ member: null as unknown }));
/** What the database holds, and what it was asked. */
const database = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  failing: null as string | null,
  asked: [] as { source: string; filters?: unknown; order: string[]; range?: [number, number] }[],
}));

const supabase = vi.hoisted(() => {
  const query = (source: string, filters?: unknown) => {
    const asked = { source, filters, order: [] as string[], range: undefined as [number, number] | undefined };
    database.asked.push(asked);
    const answer = (): Answer => {
      if (database.failing === source) return { data: null, error: { code: '57014', message: `${source} timed out at db.internal` } };
      const [start, end] = asked.range ?? [0, 999];
      return { data: (database.tables[source] ?? []).slice(start, end + 1), error: null };
    };
    const builder = {
      select: () => builder,
      order: (column: string, { ascending = true } = {}) => (asked.order.push(`${column} ${ascending ? 'up' : 'down'}`), builder),
      range: (start: number, end: number) => ((asked.range = [start, end]), builder),
      then: (done: (answer: Answer) => unknown) => Promise.resolve(answer()).then(done),
    };
    return builder;
  };
  return { from: (table: string) => query(table), rpc: (name: string, filters: unknown) => query(name, filters) };
});

vi.mock('@/lib/session', () => ({ getGroupContext: async () => session.member }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => supabase }));

const { GET: getSpendings } = await import('@/app/api/export/spendings/route');
const { GET: getIncome } = await import('@/app/api/export/income/route');
const { GET: getAll } = await import('@/app/api/export/route');

const household = { currency: 'EUR', locale: 'de-DE', timeZone: 'Europe/Berlin' };
const spendings = (search = '') => getSpendings(new Request(`http://localhost/api/export/spendings${search}`));
/** The rows of the file's sheet, with days as their numbers. */
const rowsOf = async (response: Response) => {
  const sheet = strFromU8(unzipSync(new Uint8Array(await response.arrayBuffer()))['xl/worksheets/sheet1.xml']);
  return [...sheet.matchAll(/<row .*?<\/row>/g)].map(([row]) => [...row.matchAll(/<[vt]>(.*?)<\/[vt]>/g)].map(([, value]) => value));
};
/** 21 December 2026. */
const DAY = '46377';
const spending = (more: Row = {}): Row => ({
  id: 's1',
  spent_on: '2026-12-21',
  category: 'groceries',
  bucket: 'needs',
  description: 'Bakery',
  user_id: 'u1',
  amount: 12.5,
  ...more,
});

beforeEach(() => {
  session.member = { supabase, household };
  database.failing = null;
  database.asked = [];
  database.tables = {
    categories: [
      { kind: 'expense', key: 'groceries', label: 'Храна' },
      { kind: 'expense', key: 'other', label: 'Other' },
      { kind: 'income', key: 'other', label: 'Something else' },
    ],
    profiles: [
      { id: 'u1', display_name: 'Ada', email: 'ada@example.com' },
      { id: 'u2', display_name: null, email: 'ben@example.com' },
    ],
    find_spendings: [spending()],
    income: [{ category: 'other', amount: 1234.5, effective_from: '2026-01-01' }],
  };
});

describe('GET /api/export/spendings', () => {
  it('sends the spendings as a private file, named after the day', async () => {
    const response = await spendings();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(XLSX_TYPE);
    expect(response.headers.get('content-disposition')).toBe(`attachment; filename="spencer-spendings-${todayISO('Europe/Berlin')}.xlsx"`);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await rowsOf(response)).toEqual([
      ['Date', 'Category', 'Bucket', 'Note', 'Person', 'Amount', 'Currency'],
      [DAY, 'Храна', 'Needs', 'Bakery', 'Ada', '12.5', 'EUR'],
    ]);
  });

  it('shows amounts with the decimals of the currency', async () => {
    session.member = { supabase, household: { currency: 'KWD', locale: 'en-GB', timeZone: 'Asia/Kuwait' } };
    const file = unzipSync(new Uint8Array(await (await spendings()).arrayBuffer()));
    expect(strFromU8(file['xl/styles.xml'])).toContain('formatCode="#,##0.000"');
  });

  it('names people like the app does, also those who left', async () => {
    database.tables.find_spendings = [spending({ user_id: 'u2' }), spending({ user_id: 'gone' })];
    expect((await rowsOf(await spendings())).slice(1).map((row) => row[4])).toEqual(['ben', 'Former member']);
  });

  it('takes the filters and the order of the page, and leaves its pages out', async () => {
    await spendings('?q=bakery&from=2026-12-01&to=2026-12-31&category=groceries&category=other&person=u2&min=5&sort=highest&page=3');
    const asked = database.asked.find(({ source }) => source === 'find_spendings');
    expect(asked?.filters).toEqual({
      search: 'bakery',
      first_day: '2026-12-01',
      last_day: '2026-12-31',
      category_keys: ['groceries', 'other'],
      member: 'u2',
      min_amount: 5,
    });
    expect(asked?.order[0]).toBe('amount down');
    expect(asked?.range).toEqual([0, 999]);
  });

  it('has all of them, however many requests that takes', async () => {
    database.tables.find_spendings = Array.from({ length: 2345 }, (_, i) => spending({ id: `s${i}`, amount: i + 1 }));
    const rows = await rowsOf(await spendings());
    expect(rows).toHaveLength(2346);
    expect(rows.at(-1)).toContain('2345');
  });

  it('asks a signed-out visitor to sign in', async () => {
    session.member = null;
    const response = await spendings();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: { code: 'unauthorized', message: 'Sign in first.' } });
    expect(database.asked).toEqual([]);
  });

  it.each(['find_spendings', 'categories', 'profiles'])('sends no file with a part missing when %s fails, and says nothing about why', async (source) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    database.failing = source;
    const response = await spendings();
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('db.internal');
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});

describe('GET /api/export/income', () => {
  it('sends every change of the income, with the names of income categories', async () => {
    const response = await getIncome();
    expect(response.headers.get('content-disposition')).toBe(`attachment; filename="spencer-income-${todayISO('Europe/Berlin')}.xlsx"`);
    expect(await rowsOf(response)).toEqual([
      ['From', 'Category', 'Amount per month', 'Currency'],
      ['46023', 'Something else', '1234.5', 'EUR'],
    ]);
  });
});

describe('GET /api/export', () => {
  it('sends all spendings and the income, each on a sheet of its own', async () => {
    const response = await getAll();
    expect(response.headers.get('content-disposition')).toBe(`attachment; filename="spencer-data-${todayISO('Europe/Berlin')}.xlsx"`);
    const file = unzipSync(new Uint8Array(await response.arrayBuffer()));
    expect([...strFromU8(file['xl/workbook.xml']).matchAll(/<sheet name="(.*?)"/g)].map(([, name]) => name)).toEqual([
      'Spendings',
      'Monthly income',
    ]);
    expect(strFromU8(file['xl/worksheets/sheet1.xml'])).toContain('Bakery');
    expect(strFromU8(file['xl/worksheets/sheet2.xml'])).toContain('Something else');
    expect(database.asked.find(({ source }) => source === 'find_spendings')?.filters).toEqual({});
  });
});
