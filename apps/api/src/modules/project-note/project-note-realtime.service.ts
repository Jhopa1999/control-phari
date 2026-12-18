import { Inject, Injectable, Logger } from '@nestjs/common';
import { CHAT_EVENT_BUS, type ChatEventBus, type ChatEventName } from '../chat/chat-events';
import { ProjectNoteAccessService } from './project-note-access.service';

/** Datos de un aviso: solo identificadores, nunca texto de la bitácora. */
export interface ProjectNoteSignal {
  requestId: string;
  taskId: string | null;
  noteId?: string;
  periodId?: string;
  actorUserId: string;
}

type ProjectEventName = Extract<
  ChatEventName,
  'project_note.created' | 'project_note.updated' | 'project_note.deleted' | 'restriction.opened' | 'restriction.closed'
>;

/**
 * Tiempo real de la bitácora (BL-095, 4.6). Reutiliza el bus del chat y su flujo
 * SSE (`GET /chat/stream`). El aviso lleva solo ids, y se entrega únicamente a las
 * personas con el flujo abierto que pueden ver la solicitud según el alcance de
 * lectura; la web vuelve a pedir la línea de tiempo con su propio alcance. Es un
 * efecto secundario: un fallo se registra y no afecta a la operación.
 */
@Injectable()
export class ProjectNoteRealtimeService {
  private readonly logger = new Logger(ProjectNoteRealtimeService.name);

  constructor(
    private readonly access: ProjectNoteAccessService,
    @Inject(CHAT_EVENT_BUS) private readonly bus: ChatEventBus,
  ) {}

  async publish(event: ProjectEventName, signal: ProjectNoteSignal): Promise<void> {
    try {
      const online = this.bus.subscriberIds();
      if (online.length === 0) return;
      const audience = await this.access.audience(signal.requestId, online);
      if (audience.length === 0) return;
      this.bus.publish(audience, event, signal);
    } catch (error) {
      this.logger.warn(`No fue posible publicar ${event}: ${(error as Error).message}`);
    }
  }
}
