import type { LabelProps } from 'recharts';

const HOLE_PERCENT = 56;

/** The shape that the rings of the app share. */
export const RING = { innerRadius: `${HOLE_PERCENT}%`, outerRadius: '88%', paddingAngle: 2, strokeWidth: 2 };

const LARGEST = 18;
/** How wide a character of an amount is on average, next to the size of its type. */
const CHARACTER = 0.58;

/** An amount in the middle of a ring, as large as the hole allows: IDR 12.345.678 needs more room than €5.00. */
export function RingLabel({ viewBox, amount }: { viewBox: LabelProps['viewBox']; amount: string }) {
  if (!viewBox || !('cx' in viewBox)) return null;
  const { cx, cy } = viewBox;
  // The ring is centred, so cx is half of its box. The hole is round, which leaves less than its width.
  const room = cx * 2 * (HOLE_PERCENT / 100) * 0.84;
  const size = Math.min(LARGEST, room / (amount.length * CHARACTER));
  return (
    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
      <tspan x={cx} y={cy - 6} className="fill-foreground font-semibold" fontSize={size}>
        {amount}
      </tspan>
      <tspan x={cx} y={cy + 14} className="fill-muted-foreground text-xs">
        spent
      </tspan>
    </text>
  );
}
