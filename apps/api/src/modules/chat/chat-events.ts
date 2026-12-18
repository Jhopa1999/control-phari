/**
 * Bus de eventos del chat en tiempo real (BL-091, design §5). Se define como
 * interfaz para poder cambiar la implementación en memoria por `LISTEN/NOTIFY`
 * de PostgreSQL si algún día hay varias instancias de la API.
 */
export const CHAT_EVENT_NAMES = [
  'message.created',
  'message.updated',
  'message.deleted',
  'conversation.updated',
  'conversation.read',
  'unread.changed',
  // Bitácora del proyecto (BL-095): avisos sin contenido (solo ids) para refrescar la pestaña.
  'project_note.created',
  'project_note.updated',
  'project_note.deleted',
  'restriction.opened',
  'restriction.closed',
] as const;
export type ChatEventName = (typeof CHAT_EVENT_NAMES)[number];

/** Evento entregado a una persona: `id` incremental en memoria. */
export interface ChatEvent {
  id: number;
  event: ChatEventName;
  data: unknown;
}

export type ChatEventListener = (event: ChatEvent) => void;

export interface ChatEventBus {
  /** Entrega el evento a cada persona indicada que tenga el flujo abierto. */
  publish(userIds: Iterable<string>, event: ChatEventName, data: unknown): void;
  /** Suscribe un flujo de la persona; devuelve la función que lo cancela. */
  subscribe(userId: string, listener: ChatEventListener): () => void;
  /** ¿La persona tiene el chat abierto en algún flujo? (para @aqui) */
  hasSubscribers(userId: string): boolean;
  /** Personas con algún flujo abierto (para repartir avisos de la bitácora). */
  subscriberIds(): string[];
}

/** Token de inyección del bus. */
export const CHAT_EVENT_BUS = Symbol('CHAT_EVENT_BUS');
