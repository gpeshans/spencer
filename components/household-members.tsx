'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { handOverHousehold, leaveHousehold, removeMember } from '@/lib/actions/members';
import type { Result } from '@/lib/actions/result';
import { initialsFrom } from '@/lib/format';
import { memberName } from '@/lib/members';
import { send } from '@/lib/send';
import type { GroupMember } from '@/types/models';

/** Who is in the household. The owner can remove someone or hand it over; anyone else can leave. */
export function HouseholdMembers({
  members,
  myId,
  ownerId,
  isAdmin,
}: {
  members: GroupMember[];
  myId: string;
  ownerId: string | null;
  isAdmin: boolean;
}) {
  const isOwner = myId === ownerId;
  return (
    <section aria-labelledby="members-title" className="flex flex-col gap-2">
      <h2 id="members-title" className="font-medium">
        Members
      </h2>
      <ul className="flex flex-col divide-y rounded-2xl border px-4">
        {members.map((member) => (
          <Member
            key={member.id}
            member={member}
            isMe={member.id === myId}
            isTheOwner={member.id === ownerId}
            canManage={isOwner && member.id !== myId}
          />
        ))}
      </ul>
      {!isOwner && !isAdmin && <Leave />}
      {isOwner && members.length > 1 && !isAdmin && (
        <p className="text-xs text-muted-foreground">To leave, first make someone else the owner.</p>
      )}
    </section>
  );
}

function Member({
  member,
  isMe,
  isTheOwner,
  canManage,
}: {
  member: GroupMember;
  isMe: boolean;
  isTheOwner: boolean;
  canManage: boolean;
}) {
  const [confirming, setConfirming] = useState<'remove' | 'handOver' | null>(null);
  const name = memberName(member);
  const detail = [isTheOwner && 'Owner', isMe && 'You'].filter(Boolean).join(', ');

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center gap-3">
        <Avatar>
          {member.avatar_url ? <AvatarImage src={member.avatar_url} alt="" referrerPolicy="no-referrer" /> : null}
          <AvatarFallback>{initialsFrom(member.display_name, member.email)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{name}</p>
          {member.email && <p className="truncate text-xs text-muted-foreground">{member.email}</p>}
        </div>
        {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
      </div>
      {canManage && !confirming && (
        <div className="flex gap-2 pl-11">
          <Button variant="outline" size="lg" aria-label={`Make ${name} the owner`} onClick={() => setConfirming('handOver')}>
            Make owner
          </Button>
          <Button variant="outline" size="lg" aria-label={`Remove ${name}`} onClick={() => setConfirming('remove')}>
            Remove
          </Button>
        </div>
      )}
      {confirming === 'remove' && (
        <Confirm
          text={`${name} loses access right away. What they recorded stays, under “Former member”. Open invite links stop working.`}
          label="Remove"
          destructive
          action={() => removeMember(member.id)}
          done={`${name} is no longer in the household`}
          onClose={() => setConfirming(null)}
        />
      )}
      {confirming === 'handOver' && (
        <Confirm
          text={`${name} will manage the settings, invites and members. You stay a member.`}
          label="Make owner"
          action={() => handOverHousehold(member.id)}
          done={`${name} is now the owner`}
          onClose={() => setConfirming(null)}
        />
      )}
    </li>
  );
}

function Leave() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="outline" size="lg" className="h-11" onClick={() => setConfirming(true)}>
        Leave household
      </Button>
    );
  }
  return (
    <Confirm
      text="You lose access right away. What you recorded stays, under “Former member”. To come back, you need a new invite."
      label="Leave"
      destructive
      action={leaveHousehold}
      done="You left the household"
      onClose={() => setConfirming(false)}
      // To set up another household, or to the login page while sign-up is closed.
      onDone={() => router.replace('/welcome')}
    />
  );
}

function Confirm({
  text,
  label,
  destructive = false,
  action,
  done,
  onClose,
  onDone,
}: {
  text: string;
  label: string;
  destructive?: boolean;
  action: () => Promise<Result>;
  done: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const [pending, start] = useTransition();

  function confirm() {
    start(async () => {
      const res = await send(action());
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(done);
      onClose();
      onDone?.();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{text}</p>
      <div className="flex gap-2">
        <Button size="lg" variant={destructive ? 'destructive' : 'default'} disabled={pending} onClick={confirm}>
          {pending ? 'Saving…' : label}
        </Button>
        <Button size="lg" variant="ghost" disabled={pending} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
