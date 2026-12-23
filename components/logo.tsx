import { Coin } from '@/components/coin';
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
          <Coin key={coin.fill} coin={coin} eyesClassName={blinking ? 'coin-eyes' : undefined} eyesDelay={blinking ? i * 0.35 : undefined} />
        ))}
      </g>
    </svg>
  );
}
