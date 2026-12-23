'use client';

import { formatValue, isNumeric, type FormatOptions, type ReportTable as Table } from 'report-engine/report';
import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

/**
 * A section's rows, each value shown as its column says: amounts in the
 * currency, months by name. `note` says when rows were cut; it's off where the
 * section says so itself.
 */
export function ReportTable({ table, format, note = true }: { table: Table; format: FormatOptions; note?: boolean }) {
  // Wider than its place: a keyboard scrolls what has the focus.
  const [isCut, setIsCut] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = scroller.current!;
    const observer = new ResizeObserver(() => setIsCut(element.scrollWidth > element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={scroller}
        {...(isCut && { role: 'group', 'aria-label': 'Table', tabIndex: 0 })}
        className="overflow-x-auto rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              {table.columns.map((column, index) => (
                <th key={index} className={cn('px-2 py-1.5 font-medium', isNumeric(column.format) && 'text-right')}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b last:border-0">
                {table.columns.map((column, index) => (
                  <td
                    key={index}
                    className={cn('px-2 py-1.5', isNumeric(column.format) && 'text-right whitespace-nowrap tabular-nums')}
                  >
                    {formatValue(row[column.key], column.format, format)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && table.truncated && <Truncated />}
    </div>
  );
}

export function Truncated() {
  return <p className="text-xs text-muted-foreground">Only the first rows are shown: the result was too large.</p>;
}
