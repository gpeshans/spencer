import { Coin } from '@/components/coin';
import { BRAND_COLORS, centred, COINS, TILE } from '@/lib/brand';
import { cn } from '@/lib/utils';

/**
 * How far the setup has come: each step brings one coin of the family, asleep,
 * and finishing it wakes the coin up. On the logo's tile, or bare for a panel
 * that has the tile's green already.
 */
export function SetupCoins({ step, isBare = false, className }: { step: number; isBare?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={cn('shrink-0', className)}>
      {!isBare && <rect width="100" height="100" rx={TILE.radius} fill={BRAND_COLORS.forest} />}
      <g transform={centred(isBare ? 1.1 : TILE.scale)}>
        {/* Those still to come, behind the ones that are here. */}
        {COINS.slice(step).map(({ x, y, r, fill }) => (
          <circle key={fill} cx={x} cy={y} r={r - 0.75} fill={BRAND_COLORS.forest} stroke="#ffffff" strokeOpacity={0.4} strokeWidth={1.5} strokeDasharray="3.5 3.5" />
        ))}
        {COINS.slice(0, step).map((coin, index) => (
          <Coin
            key={coin.fill}
            coin={coin}
            isAsleep={index === step - 1}
            eyesClassName={index === step - 2 ? 'coin-wakes' : undefined}
          />
        ))}
      </g>
    </svg>
  );
}
