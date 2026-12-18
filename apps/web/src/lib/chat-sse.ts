/**
 * Parser de Server-Sent Events del chat (BL-091). Módulo puro (sin DOM ni
 * red): acepta fragmentos de texto tal como llegan del `fetch`, que pueden
 * cortar un evento a la mitad, y devuelve los eventos completos. Ignora los
 * comentarios (latidos `: latido`) y la línea `retry:`.
 */

export interface RawChatEvent {
  id: string | null;
  event: string;
  data: string;
}

export interface ChatSseParser {
  push(chunk: string): RawChatEvent[];
}

export function createChatSseParser(): ChatSseParser {
  let buffer = '';
  return {
    push(chunk: string): RawChatEvent[] {
      buffer += chunk.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      const events: RawChatEvent[] = [];
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const parsed = parseBlock(block);
        if (parsed) events.push(parsed);
        boundary = buffer.indexOf('\n\n');
      }
      return events;
    },
  };
}

function parseBlock(block: string): RawChatEvent | null {
  let id: string | null = null;
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line === '' || line.startsWith(':')) continue;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? '' : line.slice(colon + 1);
    if (value.startsWith(' ')) value = value.slice(1);
    if (field === 'id') id = value;
    else if (field === 'event') event = value;
    else if (field === 'data') data.push(value);
  }
  if (data.length === 0) return null;
  return { id, event, data: data.join('\n') };
}
