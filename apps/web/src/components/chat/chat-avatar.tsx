import * as React from 'react';
import { Hash, Lock, Megaphone, Users } from 'lucide-react';
import { initialsOf } from '@/lib/chat-format';
import { cn } from '@/lib/utils';

export type ChatAvatarKind =
  | { kind: 'person'; name: string }
  | { kind: 'group' }
  | { kind: 'channel'; announceOnly?: boolean; isPrivate?: boolean };

const SIZES = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-lg',
} as const;

/**
 * Avatar decorativo (`aria-hidden`): el tipo se dice en el nombre accesible de
 * quien lo usa. Un solo tono para todos; la forma y el icono distinguen el tipo.
 */
export function ChatAvatar({
  size = 'md',
  className,
  ...kind
}: ChatAvatarKind & { size?: keyof typeof SIZES; className?: string }): React.ReactElement {
  const shape = kind.kind === 'channel' ? 'rounded-lg' : 'rounded-full';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative flex shrink-0 items-center justify-center bg-primary-subtle font-semibold text-link',
        shape,
        SIZES[size],
        className,
      )}
    >
      {kind.kind === 'person' ? initialsOf(kind.name) : null}
      {kind.kind === 'group' ? <Users className="size-1/2" /> : null}
      {kind.kind === 'channel' ? (
        <>
          {kind.announceOnly ? <Megaphone className="size-1/2" /> : <Hash className="size-1/2" />}
          {kind.isPrivate ? (
            <Lock className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-card p-px" />
          ) : null}
        </>
      ) : null}
    </span>
  );
}
