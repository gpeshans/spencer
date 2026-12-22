import { BRAND_COLORS, COINS, TILE, centred } from '@/lib/brand';
import { cn } from '@/lib/utils';

/**
 * The coin family on its dark green tile. Decorative: it always sits beside the
 * "Spencer" wordmark or a text label. `blinking` is for waiting states; the
 * coins keep their eyes open for people who prefer reduced motion.
 */
export function Logo({ className, blinking = false }: { className?: string; blinking?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn('shrink-0', className)}>
      <rect width="100" height="100" rx={TILE.radius} fill={BRAND_COLORS.forest} />
      <g transform={centred(TILE.scale)}>
        {COINS.map((coin, i) => (
          <g key={coin.fill}>
            <circle cx={coin.x} cy={coin.y} r={coin.r} fill={coin.fill} />
            <g
              fill={BRAND_COLORS.forest}
              className={blinking ? 'coin-eyes' : undefined}
              style={blinking ? { animationDelay: `${i * 0.35}s` } : undefined}
            >
              <circle cx={coin.eyes.x - coin.eyes.dx} cy={coin.eyes.y} r={coin.eyes.r} />
              <circle cx={coin.eyes.x + coin.eyes.dx} cy={coin.eyes.y} r={coin.eyes.r} />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}
