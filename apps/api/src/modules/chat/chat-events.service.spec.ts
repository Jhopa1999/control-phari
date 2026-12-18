import { formatChatSse } from './chat.controller';
import { ChatEventsService } from './chat-events.service';
import type { ChatEvent } from './chat-events';

describe('ChatEventsService (bus en memoria)', () => {
  it('entrega el evento solo a quien tiene el flujo abierto', () => {
    const bus = new ChatEventsService();
    const ana: ChatEvent[] = [];
    const beto: ChatEvent[] = [];
    bus.subscribe('ana', (e) => ana.push(e));
    bus.subscribe('beto', (e) => beto.push(e));

    bus.publish(['ana', 'carla'], 'message.created', { x: 1 });

    expect(ana).toHaveLength(1);
    expect(ana[0]).toMatchObject({ event: 'message.created', data: { x: 1 } });
    expect(beto).toHaveLength(0);
  });

  it('cada evento lleva un id incremental', () => {
    const bus = new ChatEventsService();
    const got: ChatEvent[] = [];
    bus.subscribe('ana', (e) => got.push(e));
    bus.publish(['ana'], 'unread.changed', { total: 1 });
    bus.publish(['ana'], 'unread.changed', { total: 2 });
    expect(got[1].id).toBe(got[0].id + 1);
  });

  it('varias pestañas de la misma persona reciben el evento y al cancelar dejan de recibirlo', () => {
    const bus = new ChatEventsService();
    const a: ChatEvent[] = [];
    const b: ChatEvent[] = [];
    const offA = bus.subscribe('ana', (e) => a.push(e));
    bus.subscribe('ana', (e) => b.push(e));
    expect(bus.hasSubscribers('ana')).toBe(true);

    bus.publish(['ana'], 'conversation.updated', {});
    offA();
    bus.publish(['ana'], 'conversation.updated', {});

    expect(a).toHaveLength(1);
    expect(b).toHaveLength(2);
  });

  it('sin oyentes no hay suscriptores y publicar no falla', () => {
    const bus = new ChatEventsService();
    const off = bus.subscribe('ana', () => undefined);
    off();
    expect(bus.hasSubscribers('ana')).toBe(false);
    expect(() => bus.publish(['ana'], 'message.deleted', {})).not.toThrow();
  });

  it('un oyente que falla no impide la entrega a los demás', () => {
    const bus = new ChatEventsService();
    const ok: ChatEvent[] = [];
    bus.subscribe('ana', () => {
      throw new Error('flujo roto');
    });
    bus.subscribe('ana', (e) => ok.push(e));
    expect(() => bus.publish(['ana'], 'message.updated', {})).not.toThrow();
    expect(ok).toHaveLength(1);
  });

  it('formatea el evento como Server-Sent Events', () => {
    expect(formatChatSse({ id: 7, event: 'message.created', data: { a: 'ñ' } })).toBe(
      'id: 7\nevent: message.created\ndata: {"a":"ñ"}\n\n',
    );
  });
});
