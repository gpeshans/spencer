import { Coin } from '@/components/coin';
import { COINS } from '@/lib/brand';
import { cn } from '@/lib/utils';

/** Three short points, one for each coin of the logo. */
export function CoinList({ points, className }: { points: readonly [string, string, string]; className?: string }) {
  return (
    <ul className={cn('flex flex-col gap-2.5 leading-snug text-pretty', className)}>
      {COINS.map((coin, i) => (
        <li key={coin.fill} className="flex items-start gap-3">
          <svg viewBox={`${coin.x - coin.r} ${coin.y - coin.r} ${coin.r * 2} ${coin.r * 2}`} aria-hidden="true" className="-mt-0.5 size-6 shrink-0">
            <Coin coin={coin} />
          </svg>
          {points[i]}
        </li>
      ))}
    </ul>
  );
}
