import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { CurrentActor } from '../auth/current-actor';
import { loadActorByIdentifier } from '../auth/load-actor';
import { RequestScopeService } from '../request/request-scope.service';

/** Solicitud a la que la persona tiene acceso de lectura. */
export interface RequestAccess {
  id: string;
  code: string;
  title: string;
  operationalState: string;
  mainProcessId: string | null;
  deletedAt: Date | null;
}

/** Tarea a la que la persona tiene acceso (por la solicitud de su plan). */
export interface TaskAccess {
  id: string;
  code: string;
  title: string;
  status: string;
  responsibleUserId: string | null;
  request: RequestAccess;
}

export const REQUEST_NOT_FOUND = 'No se encontró la solicitud.';
export const TASK_NOT_FOUND = 'No se encontró la tarea.';

const REQUEST_SELECT = {
  id: true,
  code: true,
  title: true,
  operationalState: true,
  mainProcessId: true,
  deletedAt: true,
} as const;

/** Tope de personas en línea que se evalúan al repartir un evento en tiempo real. */
const AUDIENCE_MAX = 300;

/**
 * Única puerta de acceso de la bitácora: quien puede ver la solicitud según el
 * alcance de lectura compartido (`RequestScopeService`) puede leer y escribir su
 * bitácora y la de sus tareas. Fuera de alcance responde 404 para no revelar que
 * existe. El ADMIN no amplía el alcance.
 */
@Injectable()
export class ProjectNoteAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: RequestScopeService,
  ) {}

  async requireRequest(actor: CurrentActor, requestId: string): Promise<RequestAccess> {
    const request = await this.prisma.request.findFirst({
      where: { AND: [{ id: requestId }, this.scope.requestScope(actor)] },
      select: REQUEST_SELECT,
    });
    if (!request) throw new NotFoundException(REQUEST_NOT_FOUND);
    return request;
  }

  async requireTask(actor: CurrentActor, taskId: string): Promise<TaskAccess> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, phase: { plan: { request: this.scope.requestScope(actor) } } },
      select: {
        id: true,
        code: true,
        title: true,
        status: true,
        responsibleUserId: true,
        phase: { select: { plan: { select: { request: { select: REQUEST_SELECT } } } } },
      },
    });
    if (!task) throw new NotFoundException(TASK_NOT_FOUND);
    const { phase, ...rest } = task;
    return { ...rest, request: phase.plan.request };
  }

  /**
   * De las personas indicadas, las activas que pueden ver la solicitud. Aplica el
   * mismo alcance que la lectura (`requestScope`) al actor de cada una, así que
   * no hay una segunda regla de alcance.
   */
  async usersWhoCanSee(requestId: string, userIds: readonly string[]): Promise<Set<string>> {
    const ids = [...new Set(userIds)];
    if (ids.length === 0) return new Set();
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids }, active: true },
      select: { id: true, identifier: true },
    });
    const allowed = new Set<string>();
    const CHUNK = 10;
    for (let i = 0; i < users.length; i += CHUNK) {
      const chunk = users.slice(i, i + CHUNK);
      const results = await Promise.all(
        chunk.map(async (user) => {
          const actor = await loadActorByIdentifier(this.prisma, user.identifier);
          if (!actor) return null;
          const found = await this.prisma.request.count({
            where: { AND: [{ id: requestId }, this.scope.requestScope(actor)] },
          });
          return found > 0 ? user.id : null;
        }),
      );
      for (const id of results) if (id) allowed.add(id);
    }
    return allowed;
  }

  /** Personas con el flujo abierto que pueden ver la solicitud (destino del tiempo real). */
  async audience(requestId: string, online: readonly string[]): Promise<string[]> {
    const candidates = online.slice(0, AUDIENCE_MAX);
    return [...(await this.usersWhoCanSee(requestId, candidates))];
  }
}
