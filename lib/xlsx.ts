import { strToU8, zipSync } from 'fflate';

export interface Sheet {
  name: string;
  /** What a column holds decides how it's shown, and lets it be sorted and added up. Widths are in characters. */
  columns: { heading: string; holds: 'text' | 'day' | 'amount'; width: number }[];
  /** Days are written YYYY-MM-DD, and amounts are numbers. */
  rows: (string | number)[][];
}

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const DOCUMENT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PART = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** The places of the styles in `styles()`. */
const STYLE = { text: 0, day: 1, amount: 2, heading: 3, amountHeading: 4 };

/**
 * Sheets as an Excel file, with amounts of so many decimals. A CSV file would be
 * simpler, but none opens right everywhere: where a comma starts the decimals,
 * Excel wants semicolons between the columns, and the preview on a Mac wants
 * commas. It could also hide a formula in a note; here, a text is always a text.
 */
export function xlsx(sheets: Sheet[], decimals: number): Uint8Array<ArrayBuffer> {
  const each = (write: (sheet: Sheet, number: number) => string) => sheets.map((sheet, i) => write(sheet, i + 1)).join('');
  const parts: Record<string, string> = {
    '[Content_Types].xml':
      `<Types xmlns="${PACKAGE}/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      `<Override PartName="/xl/workbook.xml" ContentType="${PART}.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="${PART}.styles+xml"/>` +
      each((_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${PART}.worksheet+xml"/>`) +
      '</Types>',
    '_rels/.rels':
      `<Relationships xmlns="${PACKAGE}/relationships">` +
      `<Relationship Id="workbook" Type="${DOCUMENT}/officeDocument" Target="xl/workbook.xml"/>` +
      '</Relationships>',
    'xl/workbook.xml':
      `<workbook xmlns="${MAIN}" xmlns:r="${DOCUMENT}"><bookViews><workbookView/></bookViews><sheets>` +
      each(({ name }, n) => `<sheet name="${escaped(name)}" sheetId="${n}" r:id="sheet${n}"/>`) +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      `<Relationships xmlns="${PACKAGE}/relationships">` +
      `<Relationship Id="styles" Type="${DOCUMENT}/styles" Target="styles.xml"/>` +
      each((_, n) => `<Relationship Id="sheet${n}" Type="${DOCUMENT}/worksheet" Target="worksheets/sheet${n}.xml"/>`) +
      '</Relationships>',
    'xl/styles.xml': styles(decimals),
  };
  sheets.forEach((sheet, i) => (parts[`xl/worksheets/sheet${i + 1}.xml`] = worksheet(sheet)));
  return zipSync(Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, strToU8(XML + part)])));
}

/** A sheet whose headings stay in view while the rows scroll. */
function worksheet({ columns, rows }: Sheet): string {
  const row = (cells: string[], number: number) => `<row r="${number}">${cells.join('')}</row>`;
  return (
    `<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0">` +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
    columns.map(({ width }, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('') +
    '</cols><sheetData>' +
    row(columns.map(({ heading, holds }, i) => text(place(i, 1), heading, holds === 'amount' ? STYLE.amountHeading : STYLE.heading)), 1) +
    rows.map((cells, r) => row(cells.map((value, i) => cell(place(i, r + 2), value, columns[i].holds)), r + 2)).join('') +
    '</sheetData></worksheet>'
  );
}

/** Such as C2, for the third column of the second row. */
const place = (column: number, row: number) => `${String.fromCharCode(65 + column)}${row}`;

function cell(at: string, value: string | number, holds: Sheet['columns'][number]['holds']): string {
  if (value === '') return '';
  if (holds === 'text') return text(at, String(value), STYLE.text);
  return `<c r="${at}" s="${STYLE[holds]}"><v>${holds === 'day' ? dayNumber(String(value)) : value}</v></c>`;
}

const text = (at: string, value: string, style: number) =>
  `<c r="${at}" s="${style}" t="inlineStr"><is><t>${escaped(value)}</t></is></c>`;

/** Spreadsheets count the days from the end of 1899; 1 January 1970 is number 25569. */
const dayNumber = (day: string) => Date.parse(day) / 86_400_000 + 25_569;

/** A text for XML, without the control characters that XML can't hold. */
const escaped = (value: string) =>
  value
    .replace(/[^\P{Cc}\t\n\r]|[\uFFFE\uFFFF]/gu, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Days look the same everywhere, and amounts have the marks of the region the computer is set to. */
function styles(decimals: number): string {
  const amount = decimals > 0 ? `#,##0.${'0'.repeat(decimals)}` : '#,##0';
  const style = (format: number, font: number, align: 'general' | 'left' | 'right' = 'general') =>
    `<xf numFmtId="${format}" fontId="${font}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1">` +
    `<alignment horizontal="${align}"/></xf>`;
  return (
    `<styleSheet xmlns="${MAIN}">` +
    `<numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="${amount}"/></numFmts>` +
    '<fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts>' +
    '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="5">${style(0, 0)}${style(164, 0, 'left')}${style(165, 0)}${style(0, 1)}${style(0, 1, 'right')}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  );
}
