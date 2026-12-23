import { BRAND_COLORS, type CoinShape } from '@/lib/brand';

/** One coin of the family, inside an <svg>. */
export function Coin({
  coin: { x, y, r, fill, eyes },
  isAsleep = false,
  eyesClassName,
  eyesDelay,
}: {
  coin: CoinShape;
  isAsleep?: boolean;
  /** Animates the eyes: `coin-eyes` blinks now and then, `coin-wakes` opens them once. */
  eyesClassName?: string;
  /** In seconds. */
  eyesDelay?: number;
}) {
  const [left, right] = [eyes.x - eyes.dx, eyes.x + eyes.dx];
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={fill} />
      {isAsleep ? (
        <path
          d={[left, right].map((eye) => `M${eye - eyes.r * 1.2} ${eyes.y}q${eyes.r * 1.2} ${eyes.r * 1.4} ${eyes.r * 2.4} 0`).join('')}
          fill="none"
          stroke={BRAND_COLORS.forest}
          strokeWidth={eyes.r * 0.65}
          strokeLinecap="round"
        />
      ) : (
        <g fill={BRAND_COLORS.forest} className={eyesClassName} style={eyesDelay ? { animationDelay: `${eyesDelay}s` } : undefined}>
          <circle cx={left} cy={eyes.y} r={eyes.r} />
          <circle cx={right} cy={eyes.y} r={eyes.r} />
        </g>
      )}
    </g>
  );
}
