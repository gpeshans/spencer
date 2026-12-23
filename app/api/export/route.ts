import { incomeSheet, sheetDownload, spendingsSheet } from '@/lib/export';

/** All the household's spendings and its monthly income, in one Excel file. */
export async function GET(): Promise<Response> {
  return sheetDownload('data', spendingsSheet, incomeSheet);
}
