import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { type Sheet, xlsx } from './xlsx';

const sheet = (rows: Sheet['rows'], name = 'Spendings'): Sheet => ({
  name,
  columns: [
    { heading: 'Date', holds: 'day', width: 12 },
    { heading: 'Note', holds: 'text', width: 40 },
    { heading: 'Amount', holds: 'amount', width: 14 },
  ],
  rows,
});
const partsOf = (file: Uint8Array) => Object.fromEntries(Object.entries(unzipSync(file)).map(([name, part]) => [name, strFromU8(part)]));
/** One cell of the first sheet, as it's written in the file. */
const cell = (rows: Sheet['rows'], at: string) =>
  new RegExp(`<c r="${at}".*?</c>`, 's').exec(partsOf(xlsx([sheet(rows)], 2))['xl/worksheets/sheet1.xml'])?.[0];

describe('xlsx', () => {
  it('writes days as days and amounts as numbers, so that they sort and add up', () => {
    const rows = [['2026-12-21', 'Bakery', 12.5]];
    expect(cell(rows, 'A2')).toBe('<c r="A2" s="1"><v>46377</v></c>');
    expect(cell(rows, 'C2')).toBe('<c r="C2" s="2"><v>12.5</v></c>');
    // The day after 28 February in a leap year and in another.
    expect(cell([['2028-02-29', '', 1]], 'A2')).toContain('<v>46812</v>');
    expect(cell([['2027-03-01', '', 1]], 'A2')).toContain('<v>46447</v>');
  });

  it.each(['=1+1', '+49 30 123', '-20 % off', '@home', '\t=1+1'])('keeps %j a text, which no spreadsheet runs', (note) => {
    expect(cell([['2026-12-21', note, 1]], 'B2')).toBe(`<c r="B2" s="0" t="inlineStr"><is><t>${note}</t></is></c>`);
  });

  it('writes any text so that the file stays readable', () => {
    expect(cell([['2026-12-21', ' Fish & <chips> "to go" ', 1]], 'B2')).toContain('> Fish &amp; &lt;chips&gt; &quot;to go&quot; </t>');
    expect(cell([['2026-12-21', 'Храна 🥐 مخبز', 1]], 'B2')).toContain('>Храна 🥐 مخبز</t>');
    // XML has no way to write these.
    expect(cell([['2026-12-21', 'a\u0000b\u0008c\u001Fd\uFFFEe', 1]], 'B2')).toContain('>abcde</t>');
  });

  it('leaves out the cells of empty texts, and nothing else', () => {
    expect(cell([['2026-12-21', '', 0]], 'B2')).toBeUndefined();
    expect(cell([['2026-12-21', '', 0]], 'C2')).toContain('<v>0</v>');
  });

  it.each([
    [0, '#,##0'],
    [2, '#,##0.00'],
    [3, '#,##0.000'],
  ])('shows amounts with %i decimals', (decimals, format) => {
    expect(partsOf(xlsx([sheet([])], decimals))['xl/styles.xml']).toContain(`formatCode="${format}"`);
  });

  it('can hold several sheets, in their order', () => {
    const parts = partsOf(xlsx([sheet([['2026-12-21', 'First', 1]], 'Spendings'), sheet([['2026-12-21', 'Second', 1]], 'In & out')], 2));
    expect([...parts['xl/workbook.xml'].matchAll(/<sheet name="([^"]+)"/g)].map(([, name]) => name)).toEqual(['Spendings', 'In &amp; out']);
    expect(parts['xl/worksheets/sheet1.xml']).toContain('First');
    expect(parts['xl/worksheets/sheet2.xml']).toContain('Second');
    expect(parts['[Content_Types].xml'].match(/worksheet\+xml/g)).toHaveLength(2);
  });
});
