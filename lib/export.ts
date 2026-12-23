import 'server-only';

import { BUCKETS } from '@/lib/categories';
import { currencyDecimals, todayISO } from '@/lib/format';
import { problem } from '@/lib/http';
import { memberName } from '@/lib/members';
import { everyIncome, everySpending } from '@/lib/reports';
import { getGroupContext } from '@/lib/session';
import { readView } from '@/lib/spendings-view';
import { type Sheet, xlsx, XLSX_TYPE } from '@/lib/xlsx';

type Member = NonNullable<Awaited<ReturnType<typeof getGroupContext>>>;

/** All spendings, or those of a view of the Spendings page: `params` are the ones in its address. */
export async function spendingsSheet({ supabase, household }: Member, params = new URLSearchParams()): Promise<Sheet> {
  const { categories, people } = await names(supabase);
  const view = readView(Object.fromEntries([...params.keys()].map((name) => [name, params.getAll(name)])), {
    categories: [...categories.expense.keys()],
    members: [...people.keys()],
  });
  const buckets = new Map<string, string>(BUCKETS.map(({ key, label }) => [key, label]));
  const spendings = await everySpending(view);
  return {
    name: 'Spendings',
    columns: [
      { heading: 'Date', holds: 'day', width: 12 },
      { heading: 'Category', holds: 'text', width: 22 },
      { heading: 'Bucket', holds: 'text', width: 22 },
      { heading: 'Note', holds: 'text', width: 40 },
      { heading: 'Person', holds: 'text', width: 22 },
      { heading: 'Amount', holds: 'amount', width: 14 },
      { heading: 'Currency', holds: 'text', width: 10 },
    ],
    rows: spendings.map((spending) => [
      spending.spent_on,
      categories.expense.get(spending.category) ?? spending.category,
      buckets.get(spending.bucket) ?? spending.bucket,
      spending.description,
      people.get(spending.user_id) ?? 'Former member',
      spending.amount,
      household.currency,
    ]),
  };
}

/** Every change of the monthly income, the first one first. */
export async function incomeSheet({ supabase, household }: Member): Promise<Sheet> {
  const [{ categories }, incomes] = await Promise.all([names(supabase), everyIncome()]);
  return {
    name: 'Monthly income',
    columns: [
      { heading: 'From', holds: 'day', width: 12 },
      { heading: 'Category', holds: 'text', width: 22 },
      { heading: 'Amount per month', holds: 'amount', width: 18 },
      { heading: 'Currency', holds: 'text', width: 10 },
    ],
    rows: incomes.map((income) => [
      income.effective_from,
      categories.income.get(income.category) ?? income.category,
      income.amount,
      household.currency,
    ]),
  };
}

/** What the household calls its categories and people. Fails rather than leave some out: a file is kept. */
async function names(supabase: Member['supabase']) {
  const [categories, people] = await Promise.all([
    supabase.from('categories').select('kind, key, label'),
    supabase.from('profiles').select('id, display_name, email'),
  ]);
  const error = categories.error ?? people.error;
  if (error) throw new Error(`Loading the names failed: ${error.code} ${error.message}`);
  const labels = (kind: 'expense' | 'income') =>
    new Map((categories.data ?? []).filter((category) => category.kind === kind).map(({ key, label }) => [key, label]));
  return {
    categories: { expense: labels('expense'), income: labels('income') },
    people: new Map((people.data ?? []).map((person) => [person.id, memberName(person)])),
  };
}

/** Answers with an Excel file of these sheets of the household's data, or with what went wrong. */
export async function sheetDownload(name: string, ...sheets: ((member: Member) => Promise<Sheet>)[]): Promise<Response> {
  const member = await getGroupContext();
  if (!member) return problem(401, 'unauthorized', 'Sign in first.');
  const { currency, timeZone } = member.household;
  try {
    return new Response(xlsx(await Promise.all(sheets.map((load) => load(member))), currencyDecimals(currency)), {
      headers: {
        'Content-Type': XLSX_TYPE,
        'Content-Disposition': `attachment; filename="spencer-${name}-${todayISO(timeZone)}.xlsx"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error(`the ${name} download failed:`, error);
    return problem(500, 'internal', 'Something went wrong. Try again in a moment.');
  }
}
