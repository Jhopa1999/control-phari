import * as React from 'react';
import { RichText } from '@/components/rich-text';
import type { ChatMention } from '@/lib/chat';

/**
 * Cuerpo de un mensaje. El render seguro (parser propio, sin HTML, enlaces solo
 * http/https) vive en `RichText`, que comparte con la bitácora.
 */
export function MessageBody({
  body,
  mentions,
  myUserId,
  mine,
}: {
  body: string;
  mentions: ChatMention[];
  myUserId: string | null;
  mine: boolean;
}): React.ReactElement {
  const labels = React.useMemo(() => {
    const out = mentions.filter((m) => m.kind === 'PERSONA').map((m) => `@${m.name}`);
    if (mentions.some((m) => m.kind === 'CANAL')) out.push('@canal');
    if (mentions.some((m) => m.kind === 'AQUI')) out.push('@aqui');
    return out;
  }, [mentions]);
  const myMention = mentions.find((m) => m.kind === 'PERSONA' && m.userId === myUserId);
  return (
    <RichText
      body={body}
      mentionLabels={labels}
      myLabel={myMention ? `@${myMention.name}` : null}
      surface={mine ? 'bubble-own' : 'bubble'}
    />
  );
}
