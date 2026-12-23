import { sheetDownload, spendingsSheet } from '@/lib/export';

/** The household's spendings as an Excel file, filtered like the Spendings page with the same address. */
export async function GET(request: Request): Promise<Response> {
  return sheetDownload('spendings', (member) => spendingsSheet(member, new URL(request.url).searchParams));
}
