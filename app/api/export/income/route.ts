import { incomeSheet, sheetDownload } from '@/lib/export';

/** Every change of the household's monthly income as an Excel file. */
export async function GET(): Promise<Response> {
  return sheetDownload('income', incomeSheet);
}
