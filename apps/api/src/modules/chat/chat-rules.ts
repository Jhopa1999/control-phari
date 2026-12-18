import { CAPABILITY_CATALOG, CapabilityKey } from '../auth/capability-matrix';
import type { CurrentActor } from '../auth/current-actor';
import type { ChatMemberRole, ChatConversationType } from './chat.constants';

/**
 * Reglas de permisos del chat (BL-091, design §4). Funciones puras: las usa el
 * servicio y las prueban los specs sin base de datos.
 */

/** Clave única de un mensaje directo: los dos ids ordenados. */
export function directKeyOf(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

/**
 * Capacidad `chat.channel.public.create`: la lista de roles sale del catálogo
 * de capacidades (única fuente), no de una copia.
 */
export function canCreatePublicChannel(actor: Pick<CurrentActor, 'roleCodes'>): boolean {
  const def = CAPABILITY_CATALOG.find((c) => c.key === CapabilityKey.CHAT_CHANNEL_PUBLIC_CREATE);
  return def !== undefined && def.roles.some((role) => actor.roleCodes.has(role));
}

/** Jefe de área o líder de proceso: publican en canales de solo anuncios y usan @canal sin tope. */
export function isAnnouncer(actor: Pick<CurrentActor, 'isJefeArea' | 'isLiderProceso'>): boolean {
  return actor.isJefeArea || actor.isLiderProceso;
}

export interface PublishContext {
  type: ChatConversationType;
  announceOnly: boolean;
}

/** Quién publica: en un canal de solo anuncios, el dueño, el jefe y el líder. */
export function canPublish(
  conversation: PublishContext,
  role: ChatMemberRole,
  actor: Pick<CurrentActor, 'isJefeArea' | 'isLiderProceso'>,
): boolean {
  if (conversation.type !== 'CANAL' || !conversation.announceOnly) return true;
  return role === 'DUENO' || isAnnouncer(actor);
}

/** Editar: solo dentro de la ventana en minutos desde el envío (0 = no se edita). */
export function isWithinEditWindow(createdAt: Date, now: Date, minutes: number): boolean {
  if (minutes <= 0) return false;
  return now.getTime() - createdAt.getTime() <= minutes * 60_000;
}

/**
 * `@canal`: el dueño, el jefe y el líder siempre; el resto solo en
 * conversaciones de hasta `max` personas.
 */
export function canMentionChannel(input: {
  role: ChatMemberRole;
  actor: Pick<CurrentActor, 'isJefeArea' | 'isLiderProceso'>;
  memberCount: number;
  max: number;
}): boolean {
  if (input.role === 'DUENO' || isAnnouncer(input.actor)) return true;
  return input.memberCount <= input.max;
}
