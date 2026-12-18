import { expect, test } from '@playwright/test';
import { createChatSseParser } from '../apps/web/src/lib/chat-sse';
import {
  dayLabel,
  extractCodes,
  formatBadge,
  formatThousands,
  initialsOf,
  mentionQueryAt,
  parseBody,
  parseInline,
  pickedMentionIds,
  rowTime,
  safeHttpUrl,
  type InlineNode,
} from '../apps/web/src/lib/chat-format';

// Hoy ficticio: jueves 17 de diciembre de 2026, 10:42 (hora local).
const NOW = new Date(2026, 11, 17, 10, 42);

test.describe('chat-format: contadores y fechas', () => {
  test('99+ por encima de 99 y miles con espacio fino', () => {
    expect(formatBadge(5)).toBe('5');
    expect(formatBadge(99)).toBe('99');
    expect(formatBadge(100)).toBe('99+');
    expect(formatThousands(3250)).toBe('3\u202f250');
    expect(formatThousands(40)).toBe('40');
  });

  test('iniciales de dos letras en mayúsculas', () => {
    expect(initialsOf('Rafael Ortiz')).toBe('RO');
    expect(initialsOf('Ana María Torres')).toBe('AT');
    expect(initialsOf('#Gestión de demanda')).toBe('GD');
    expect(initialsOf('')).toBe('?');
  });

  test('hora de la fila: hoy HH:mm, ayer, día abreviado, fecha corta y con año', () => {
    expect(rowTime(new Date(2026, 11, 17, 8, 5), NOW)).toBe('08:05');
    expect(rowTime(new Date(2026, 11, 16, 23, 0), NOW)).toBe('Ayer');
    expect(rowTime(new Date(2026, 11, 14, 9, 0), NOW)).toBe('lun');
    expect(rowTime(new Date(2026, 6, 12, 9, 0), NOW)).toBe('12 jul');
    expect(rowTime(new Date(2025, 6, 12, 9, 0), NOW)).toBe('12 jul 2025');
  });

  test('separador de día', () => {
    expect(dayLabel(new Date(2026, 11, 17, 1, 0), NOW)).toBe('Hoy');
    expect(dayLabel(new Date(2026, 11, 16, 1, 0), NOW)).toBe('Ayer');
    expect(dayLabel(new Date(2026, 11, 14, 1, 0), NOW)).toBe('lunes 14 de diciembre');
    expect(dayLabel(new Date(2025, 11, 14, 1, 0), NOW)).toBe('domingo 14 de diciembre de 2025');
  });
});

test.describe('chat-format: render seguro del texto', () => {
  const texts = (nodes: InlineNode[]): string => nodes.map((n) => (n.t === 'text' ? n.text : `[${n.t}]`)).join('');

  test('un <script> o HTML queda como texto literal', () => {
    const nodes = parseInline('<script>alert(1)</script> <b>hola</b>');
    expect(nodes).toEqual([{ t: 'text', text: '<script>alert(1)</script> <b>hola</b>' }]);
  });

  test('solo se enlazan http y https', () => {
    expect(safeHttpUrl('https://gibo.example/a?b=1')).toBe('https://gibo.example/a?b=1');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,hola')).toBeNull();
    const nodes = parseInline('mira https://gibo.example/x. Gracias');
    expect(nodes[1]).toEqual({ t: 'link', href: 'https://gibo.example/x', text: 'https://gibo.example/x' });
    expect(texts(nodes)).toBe('mira [link]. Gracias');
    expect(texts(parseInline('javascript:alert(1)'))).toBe('javascript:alert(1)');
  });

  test('negrita, cursiva, código y códigos vivos', () => {
    expect(texts(parseInline('**fuerte** y _suave_ con `x`'))).toBe('[strong] y [em] con [code]');
    const nodes = parseInline('Revisa PRY-0042 y PRY-0042-T07');
    expect(nodes.filter((n) => n.t === 'ref')).toEqual([
      { t: 'ref', code: 'PRY-0042' },
      { t: 'ref', code: 'PRY-0042-T07' },
    ]);
  });

  test('menciones: solo las resueltas y @canal/@aqui', () => {
    const nodes = parseInline('Hola @Rafael Ortiz, @canal y @aqui; @Otro no', ['@Rafael Ortiz']);
    expect(nodes.filter((n) => n.t === 'mention').map((n) => (n.t === 'mention' ? n.label : ''))).toEqual([
      '@Rafael Ortiz',
      '@canal',
      '@aqui',
    ]);
  });

  test('bloques: lista, código y párrafos', () => {
    const blocks = parseBody('intro\n- uno\n- dos\n```\nconst a = 1;\n```\nfin');
    expect(blocks.map((b) => b.t)).toEqual(['paragraph', 'list', 'pre', 'paragraph']);
    const pre = blocks[2];
    expect(pre.t === 'pre' ? pre.text : '').toBe('const a = 1;');
  });

  test('hasta 3 códigos distintos por mensaje', () => {
    expect(extractCodes('PRY-0001 PRY-0001 PRY-0002 PRY-0003 PRY-0004')).toEqual([
      'PRY-0001',
      'PRY-0002',
      'PRY-0003',
    ]);
  });
});

test.describe('chat-format: menciones al escribir', () => {
  test('el @ abre la consulta al inicio o tras un espacio, no dentro de una palabra', () => {
    expect(mentionQueryAt('@ra', 3)).toEqual({ start: 0, query: 'ra' });
    expect(mentionQueryAt('hola @ra', 8)).toEqual({ start: 5, query: 'ra' });
    expect(mentionQueryAt('correo@dominio', 14)).toBeNull();
    expect(mentionQueryAt('sin arroba', 10)).toBeNull();
  });

  test('solo se envían las personas cuyo nombre sigue en el texto', () => {
    const picked = [
      { id: 'u1', label: 'Rafael Ortiz' },
      { id: 'u2', label: 'Ana Torres' },
    ];
    expect(pickedMentionIds('Hola @Rafael Ortiz', picked)).toEqual(['u1']);
    expect(pickedMentionIds('Hola @Rafael', picked)).toEqual([]);
  });
});

test.describe('chat-sse', () => {
  test('junta eventos cortados a la mitad e ignora latidos y retry', () => {
    const parser = createChatSseParser();
    expect(parser.push('retry: 5000\n\n: latido\n\n')).toEqual([]);
    expect(parser.push('id: 7\nevent: unread.changed\ndata: {"total"')).toEqual([]);
    expect(parser.push(':2,"mentions":1}\n\nid: 8\nevent: message.deleted\ndata: {"a":1}\n\n')).toEqual([
      { id: '7', event: 'unread.changed', data: '{"total":2,"mentions":1}' },
      { id: '8', event: 'message.deleted', data: '{"a":1}' },
    ]);
  });
});
