import 'reflect-metadata';
import { ChatController } from './chat.controller';
import { ChatEventsService } from './chat-events.service';
import { ROLES_KEY } from '../auth/roles.decorator';
import { integranteActor } from '../../testing/capacity-fixtures';

class FakeResponse {
  headers: Record<string, string> = {};
  chunks: string[] = [];
  writableEnded = false;
  private closeListener: (() => void) | undefined;
  status = jest.fn();
  setHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  flushHeaders = jest.fn();
  write(chunk: string) {
    this.chunks.push(chunk);
    return true;
  }
  end() {
    this.writableEnded = true;
  }
  on(_event: 'close', listener: () => void) {
    this.closeListener = listener;
  }
  close() {
    this.closeListener?.();
  }
}

describe('ChatController', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  function build() {
    const events = new ChatEventsService();
    const controller = new ChatController({} as never, {} as never, {} as never, events);
    return { controller, events };
  }

  it('GET /chat/stream abre un flujo SSE sin búfer, entrega eventos y manda latido cada 25 s', () => {
    const { controller, events } = build();
    const res = new FakeResponse();

    controller.stream(integranteActor(), res);

    expect(res.headers['Content-Type']).toContain('text/event-stream');
    expect(res.headers['Cache-Control']).toContain('no-cache');
    expect(res.headers['X-Accel-Buffering']).toBe('no');
    expect(res.flushHeaders).toHaveBeenCalled();

    events.publish(['ui'], 'message.created', { conversationId: 'c1' });
    expect(res.chunks.join('')).toContain('event: message.created');

    jest.advanceTimersByTime(25_000);
    expect(res.chunks[res.chunks.length - 1]).toBe(': latido\n\n');
  });

  it('al cerrar la conexión se cancela la suscripción y el latido', () => {
    const { controller, events } = build();
    const res = new FakeResponse();
    controller.stream(integranteActor(), res);
    expect(events.hasSubscribers('ui')).toBe(true);

    res.close();
    const before = res.chunks.length;
    jest.advanceTimersByTime(60_000);

    expect(events.hasSubscribers('ui')).toBe(false);
    expect(res.chunks).toHaveLength(before);
  });

  it('el chat está abierto a los cuatro roles: no declara @Roles', () => {
    expect(Reflect.getMetadata(ROLES_KEY, ChatController)).toBeUndefined();
  });
});
