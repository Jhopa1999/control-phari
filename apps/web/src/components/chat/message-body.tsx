import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import { CodeCard } from '@/components/chat/code-card';
import { IdChip } from '@/components/id-chip';
import { extractCodes, parseBody, type InlineNode } from '@/lib/chat-format';
import type { ChatMention } from '@/lib/chat';
import { cn } from '@/lib/utils';

function renderInline(
  nodes: InlineNode[],
  ctx: { myLabel: string | null; mine: boolean },
): React.ReactNode[] {
  return nodes.map((node, index) => {
    switch (node.t) {
      case 'text':
        return <React.Fragment key={index}>{node.text}</React.Fragment>;
      case 'code':
        return (
          <code key={index} className={cn('rounded px-1 py-0.5 font-mono text-xs', ctx.mine ? 'bg-card/70' : 'bg-muted')}>
            {node.text}
          </code>
        );
      case 'strong':
        return (
          <strong key={index} className="font-semibold">
            {renderInline(node.children, ctx)}
          </strong>
        );
      case 'em':
        return <em key={index}>{renderInline(node.children, ctx)}</em>;
      case 'link':
        return (
          <a
            key={index}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-link underline underline-offset-2"
          >
            {node.text}
            <ExternalLink aria-hidden="true" className="ml-0.5 inline size-3 align-baseline" />
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        );
      case 'ref':
        return <IdChip key={index} code={node.code} variant="full" className="align-baseline" />;
      case 'mention': {
        const toMe = ctx.myLabel !== null && node.label === ctx.myLabel;
        return (
          <span
            key={index}
            className={cn(
              'rounded px-1 font-medium text-link',
              ctx.mine ? 'bg-card/70' : 'bg-primary-subtle',
              toMe && 'font-semibold',
            )}
          >
            {node.label}
            {toMe ? <span className="sr-only"> (tú)</span> : null}
          </span>
        );
      }
    }
  });
}

/**
 * Cuerpo de un mensaje. Parser propio que produce nodos de React: nunca se usa
 * `dangerouslySetInnerHTML`, así que un `<script>` o HTML se ve como texto
 * literal. Los enlaces solo son http/https.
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
  const ctx = { myLabel: myMention ? `@${myMention.name}` : null, mine };
  const blocks = React.useMemo(() => parseBody(body, labels), [body, labels]);
  const codes = React.useMemo(() => extractCodes(body, 3), [body]);

  return (
    <div className="flex flex-col gap-1.5">
      {blocks.map((block, index) => {
        if (block.t === 'pre') {
          return (
            <pre
              key={index}
              role="region"
              aria-label="Bloque de código"
              tabIndex={0}
              className={cn(
                'overflow-x-auto rounded-md p-2 font-mono text-xs focus-visible:outline-2 focus-visible:outline-ring',
                mine ? 'bg-card/70' : 'bg-muted',
              )}
            >
              {block.text}
            </pre>
          );
        }
        if (block.t === 'list') {
          return (
            <ul key={index} className="list-disc pl-5">
              {block.items.map((item, i) => (
                <li key={i}>{renderInline(item, ctx)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={index} className="whitespace-pre-wrap">
            {renderInline(block.children, ctx)}
          </p>
        );
      })}
      {codes.map((code) => (
        <CodeCard key={code} code={code} onOwnBubble={mine} />
      ))}
    </div>
  );
}
