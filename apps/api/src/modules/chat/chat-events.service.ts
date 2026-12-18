import { Injectable, Logger } from '@nestjs/common';
import type { ChatEvent, ChatEventBus, ChatEventListener, ChatEventName } from './chat-events';

/**
 * Bus en memoria: un conjunto de oyentes por persona dentro de la instancia de
 * la API. Producción tiene una sola instancia (compose.prod.yaml).
 */
@Injectable()
export class ChatEventsService implements ChatEventBus {
  private readonly logger = new Logger(ChatEventsService.name);
  private readonly listeners = new Map<string, Set<ChatEventListener>>();
  private nextId = 1;

  publish(userIds: Iterable<string>, event: ChatEventName, data: unknown): void {
    const targets = new Set(userIds);
    for (const userId of targets) {
      const set = this.listeners.get(userId);
      if (!set || set.size === 0) continue;
      const payload: ChatEvent = { id: this.nextId++, event, data };
      for (const listener of [...set]) {
        try {
          listener(payload);
        } catch (error) {
          // Un flujo roto no debe afectar a los demás ni a quien envía.
          this.logger.warn(`Falló la entrega de ${event}: ${(error as Error).message}`);
        }
      }
    }
  }

  subscribe(userId: string, listener: ChatEventListener): () => void {
    let set = this.listeners.get(userId);
    if (!set) {
      set = new Set();
      this.listeners.set(userId, set);
    }
    set.add(listener);
    return () => {
      const current = this.listeners.get(userId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) this.listeners.delete(userId);
    };
  }

  subscriberIds(): string[] {
    return [...this.listeners.keys()];
  }

  hasSubscribers(userId: string): boolean {
    return (this.listeners.get(userId)?.size ?? 0) > 0;
  }
}
