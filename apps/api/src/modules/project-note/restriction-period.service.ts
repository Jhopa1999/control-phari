import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import type { CurrentActor } from '../auth/current-actor';
import { ProjectNoteParamsService } from './project-note-params.service';
import { ProjectNoteRealtimeService } from './project-note-realtime.service';
import { normalizeBody } from './project-note-text';
import { NO_REASON_TEXT, type RestrictionClosedBy } from './project-note.constants';

/** Aviso que se publica DESPUÉS de confirmar la transacción que abrió o cerró un periodo. */
export interface RestrictionChange {
  event: 'restriction.opened' | 'restriction.closed';
  requestId: string;
  taskId: string | null;
  periodId: string;
  actorUserId: string;
}

type Tx = Prisma.TransactionClient;

/**
 * Abre y cierra los periodos de restricción (BL-095, 4.3). Los métodos que
 * reciben `tx` se ejecutan DENTRO de la transacción del bloqueo o desbloqueo
 * (tarea o solicitud), de modo que el estado y el periodo se confirman juntos.
 * Son tolerantes: abrir cuando ya hay un periodo abierto, o cerrar cuando no hay
 * ninguno (bloqueos anteriores a la bitácora), no hace nada.
 */
@Injectable()
export class RestrictionPeriodService {
  constructor(
    private readonly params: ProjectNoteParamsService,
    private readonly audit: AuditService,
    private readonly realtime: ProjectNoteRealtimeService,
  ) {}

  /**
   * Con el parámetro `CIERRE_RESTRICCION_OBLIGATORIO` activo, un desbloqueo sin
   * nota de cierre responde 400. Se llama ANTES de abrir la transacción.
   */
  async assertClosingNote(closingNote: string | undefined): Promise<void> {
    if (closingNote !== undefined && normalizeBody(closingNote) !== '') return;
    const params = await this.params.get();
    if (params.cierreRestriccionObligatorio) {
      throw new BadRequestException('Escribe cómo se resolvió la restricción (nota de cierre).');
    }
  }

  /** Abre el periodo de una tarea o, sin `task`, de la solicitud, con el motivo como primera nota. */
  async open(
    tx: Tx,
    input: {
      requestId: string;
      mainProcessId: string | null;
      task?: { id: string; code: string } | null;
      actor: CurrentActor;
      reason?: string | null;
    },
  ): Promise<RestrictionChange | null> {
    const taskId = input.task?.id ?? null;
    const existing = await tx.restrictionPeriod.findFirst({
      where: { requestId: input.requestId, taskId, endedAt: null },
      select: { id: true },
    });
    if (existing) return null;
    const reasonText = normalizeBody(input.reason ?? '');
    const now = new Date();
    const period = await tx.restrictionPeriod.create({
      data: {
        requestId: input.requestId,
        taskId,
        taskCode: input.task?.code ?? null,
        startedAt: now,
        startedByUserId: input.actor.userId,
        reason: reasonText === '' ? NO_REASON_TEXT : reasonText,
        origin: 'SISTEMA',
      },
    });
    if (reasonText !== '') {
      // El motivo es la primera nota del periodo; comparte la fecha de inicio para
      // distinguirla de las notas de seguimiento (que son posteriores).
      await tx.projectNote.create({
        data: {
          requestId: input.requestId,
          taskId,
          taskCode: input.task?.code ?? null,
          type: 'RESTRICCION',
          body: reasonText,
          authorUserId: input.actor.userId,
          restrictionPeriodId: period.id,
          createdAt: now,
        },
      });
    }
    await this.audit.record(tx, {
      actorUserId: input.actor.userId,
      action: 'CREATE',
      objectType: 'RESTRICTION_PERIOD',
      objectId: period.id,
      scopeProcessId: input.mainProcessId,
      before: null,
      after: {
        requestId: input.requestId,
        taskId,
        taskCode: input.task?.code ?? null,
        startedAt: now.toISOString(),
        reason: period.reason,
      },
    });
    return {
      event: 'restriction.opened',
      requestId: input.requestId,
      taskId,
      periodId: period.id,
      actorUserId: input.actor.userId,
    };
  }

  /** Cierra el periodo abierto de la tarea o de la solicitud (si lo hay). */
  async close(
    tx: Tx,
    input: {
      requestId: string;
      mainProcessId: string | null;
      taskId: string | null;
      actor: CurrentActor;
      closingNote?: string | null;
      closedBy: RestrictionClosedBy;
      /** Texto de cierre cuando no hay nota (p. ej. «cerrado por cambio de estado»). */
      defaultNote?: string | null;
    },
  ): Promise<RestrictionChange | null> {
    const period = await tx.restrictionPeriod.findFirst({
      where: { requestId: input.requestId, taskId: input.taskId, endedAt: null },
    });
    if (!period) return null;
    const note = normalizeBody(input.closingNote ?? '');
    const now = new Date();
    const closingNote = note !== '' ? note : (input.defaultNote ?? null);
    const closed = await tx.restrictionPeriod.update({
      where: { id: period.id },
      data: {
        endedAt: now,
        endedByUserId: input.actor.userId,
        closingNote,
        closedBy: input.closedBy,
      },
    });
    await this.audit.record(tx, {
      actorUserId: input.actor.userId,
      action: 'UPDATE',
      objectType: 'RESTRICTION_PERIOD',
      objectId: period.id,
      scopeProcessId: input.mainProcessId,
      before: { open: true, startedAt: period.startedAt.toISOString() },
      after: {
        open: false,
        endedAt: now.toISOString(),
        closedBy: closed.closedBy,
        closingNote: closed.closingNote,
      },
    });
    return {
      event: 'restriction.closed',
      requestId: input.requestId,
      taskId: input.taskId,
      periodId: period.id,
      actorUserId: input.actor.userId,
    };
  }

  /**
   * Cierra los periodos abiertos de tareas que se van a eliminar del plan (borrar
   * una tarea o reemplazar el plan por Excel). Las notas y periodos se conservan.
   */
  async closeForDeletedTasks(
    tx: Tx,
    input: { requestId: string; mainProcessId: string | null; taskIds: readonly string[]; actor: CurrentActor },
  ): Promise<RestrictionChange[]> {
    if (input.taskIds.length === 0) return [];
    const open = await tx.restrictionPeriod.findMany({
      where: { requestId: input.requestId, taskId: { in: [...input.taskIds] }, endedAt: null },
      select: { taskId: true },
    });
    const changes: RestrictionChange[] = [];
    for (const row of open) {
      const change = await this.close(tx, {
        requestId: input.requestId,
        mainProcessId: input.mainProcessId,
        taskId: row.taskId,
        actor: input.actor,
        closedBy: 'CAMBIO_ESTADO',
        defaultNote: 'Cerrado por cambio de estado: la tarea se eliminó del plan.',
      });
      if (change) changes.push(change);
    }
    return changes;
  }

  /** Publica los avisos en tiempo real tras confirmar la transacción. Nunca lanza. */
  async afterCommit(changes: ReadonlyArray<RestrictionChange | null | undefined>): Promise<void> {
    for (const change of changes) {
      if (!change) continue;
      await this.realtime.publish(change.event, {
        requestId: change.requestId,
        taskId: change.taskId,
        periodId: change.periodId,
        actorUserId: change.actorUserId,
      });
    }
  }
}
