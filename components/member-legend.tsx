'use client';

import { useHousehold } from '@/components/household-provider';
import { type OnPick, PickChevron, PickRow } from '@/components/pick-row';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { formatMoney, initialsFrom } from '@/lib/format';
import type { MemberSeries } from '@/lib/members';
import type { AuthoredSpending } from '@/types/models';

/**
 * Identity for the split-by-member charts: avatar, name, share and amount. It's
 * the legend, so it is always present — the colour of a slice or a stack segment
 * only means something next to it. Values wear text tokens, never the member
 * colour; the avatar ring beside them carries the identity.
 *
 * With `onPick` and the month's `spendings` the rows can be picked, exactly as in
 * the bucket goal chart.
 */
export function MemberLegend({
  series,
  spendings = [],
  picked = null,
  onPick,
}: {
  series: MemberSeries[];
  spendings?: AuthoredSpending[];
  picked?: string | null;
  onPick?: OnPick;
}) {
  const household = useHousehold();

  return (
    <div className="flex flex-col">
      {series.map((m) => {
        // Who is picked can be let go of, even with nothing in what else is picked.
        const canPick = onPick !== undefined && (m.total > 0 || picked === m.userId);
        const isPicked = canPick && picked === m.userId;

        return (
          <PickRow
            key={m.userId}
            className="flex items-center gap-3 py-2"
            isPicked={isPicked}
            onPick={canPick ? (pressed) => onPick(m.userId, pressed) : undefined}
            behind={{ label: `${m.name}’s spendings`, color: m.color, total: m.total, spendings: spendings.filter((s) => s.user_id === m.userId) }}
          >
            {/* The colour ring is what ties this row to its slice / stack segment. */}
            <Avatar className="size-8 shrink-0" style={{ boxShadow: `0 0 0 2px ${m.color}` }}>
              {m.avatarUrl ? (
                <AvatarImage src={m.avatarUrl} alt="" referrerPolicy="no-referrer" />
              ) : null}
              <AvatarFallback className="text-xs">
                {initialsFrom(m.name, m.email)}
              </AvatarFallback>
            </Avatar>
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-sm font-medium">{m.name}</span>
              {canPick && <PickChevron isPicked={isPicked} />}
            </span>
            <span className="text-sm tabular-nums text-muted-foreground">
              {Math.round(m.pct)}%
            </span>
            <span className="min-w-20 shrink-0 whitespace-nowrap text-right text-sm font-medium tabular-nums">
              {formatMoney(m.total, household)}
            </span>
          </PickRow>
        );
      })}
    </div>
  );
}
