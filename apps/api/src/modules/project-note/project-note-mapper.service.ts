import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import type { CurrentActor } from '../auth/current-actor';
import { readableRequestIds } from '../request/request-scope.service';
import type { ProjectNoteDto, ProjectNoteRefDto } from './dto/project-note.dto';
import { canDeleteNote, canEditNote, writeBlockedReason, type NoteViewer } from './project-note-rules';
import type { ProjectNoteType } from './project-note.constants';

/** Relaciones que necesita el mapeo de una nota, en una sola consulta (sin N+1). */
export const NOTE_INCLUDE = {
  author: { select: { id: true, name: true } },
  deletedBy: { select: { name: true } },
  mentions: { select: { user: { select: { id: true, name: true } } } },
  refs: { select: { refRequestId: true, refTaskId: true, refTaskCode: true } },
  _count: { select: { revisions: true } },
} satisfies Prisma.ProjectNoteInclude;

type NoteBase = Prisma.ProjectNoteGetPayload<{ include: typeof NOTE_INCLUDE }>;

/** Nota con sus respuestas ya cargadas (solo las raíces las traen). */
export type ProjectNoteRow = NoteBase & { replies?: NoteBase[] };

/**
 * Convierte filas de notas en DTO. Calcula por nota `canEdit`, `canDelete` y
 * `canReply` (la web no deduce permisos) y resuelve lo citado con el alcance de
 * quien mira: el título de lo que no puede ver no se revela.
 */
@Injectable()
export class ProjectNoteMapperService {
  constructor(private readonly prisma: PrismaService) {}

  viewerOf(actor: CurrentActor, editMinutes: number): NoteViewer {
    return { userId: actor.userId, isJefeArea: actor.isJefeArea, now: new Date(), editMinutes };
  }

  async toDtos(actor: CurrentActor, rows: readonly ProjectNoteRow[], viewer: NoteViewer): Promise<ProjectNoteDto[]> {
    if (rows.length === 0) return [];
    const all: NoteBase[] = [];
    for (const row of rows) {
      all.push(row);
      for (const reply of row.replies ?? []) all.push(reply);
    }
    const requestIds = [...new Set(all.map((n) => n.requestId))];
    const taskIds = [...new Set(all.flatMap((n) => (n.taskId ? [n.taskId] : [])))];
    const refRequestIds = [...new Set(all.flatMap((n) => n.refs.flatMap((r) => (r.refRequestId ? [r.refRequestId] : []))))];
    const refTaskIds = [...new Set(all.flatMap((n) => n.refs.flatMap((r) => (r.refTaskId ? [r.refTaskId] : []))))];

    const [requests, tasks, refTasks] = await Promise.all([
      this.prisma.request.findMany({
        where: { id: { in: [...new Set([...requestIds, ...refRequestIds])] } },
        select: { id: true, code: true, title: true, operationalState: true, deletedAt: true },
      }),
      taskIds.length > 0
        ? this.prisma.task.findMany({ where: { id: { in: taskIds } }, select: { id: true } })
        : Promise.resolve([] as Array<{ id: string }>),
      refTaskIds.length > 0
        ? this.prisma.task.findMany({
            where: { id: { in: refTaskIds } },
            select: { id: true, title: true, phase: { select: { plan: { select: { requestId: true } } } } },
          })
        : Promise.resolve([] as Array<{ id: string; title: string; phase: { plan: { requestId: string } } }>),
    ]);
    const requestById = new Map(requests.map((r) => [r.id, r]));
    const taskExists = new Set(tasks.map((t) => t.id));
    const refTaskById = new Map(refTasks.map((t) => [t.id, t]));
    const readable = await readableRequestIds(this.prisma, actor, [
      ...refRequestIds,
      ...refTasks.map((t) => t.phase.plan.requestId),
    ]);

    const mapOne = (note: NoteBase, replies: ProjectNoteDto[]): ProjectNoteDto => {
      const request = requestById.get(note.requestId);
      const blocked = request ? writeBlockedReason(request) : 'La solicitud ya no está disponible.';
      const deleted = note.deletedAt !== null;
      const refs: ProjectNoteRefDto[] = deleted
        ? []
        : note.refs.map((ref) => {
            if (ref.refTaskId) {
              const task = refTaskById.get(ref.refTaskId);
              const visible = task !== undefined && readable.has(task.phase.plan.requestId);
              return {
                kind: 'TASK' as const,
                code: ref.refTaskCode ?? '',
                id: visible ? ref.refTaskId : null,
                title: visible ? task.title : null,
              };
            }
            const target = ref.refRequestId ? requestById.get(ref.refRequestId) : undefined;
            const visible = target !== undefined && ref.refRequestId !== null && readable.has(ref.refRequestId);
            return {
              kind: 'REQUEST' as const,
              code: target?.code ?? '',
              id: visible ? (ref.refRequestId as string) : null,
              title: visible ? target.title : null,
            };
          });
      return {
        id: note.id,
        requestId: note.requestId,
        requestCode: request?.code ?? '',
        taskId: note.taskId,
        taskCode: note.taskCode,
        taskDeleted: note.taskId !== null && !taskExists.has(note.taskId),
        type: note.type as ProjectNoteType,
        body: deleted ? null : note.body,
        deleted,
        deletedAt: note.deletedAt,
        deletedByName: note.deletedBy?.name ?? null,
        author: { id: note.author.id, name: note.author.name },
        createdAt: note.createdAt,
        edited: note.editedAt !== null,
        editedAt: note.editedAt,
        revisionCount: deleted ? 0 : note._count.revisions,
        parentId: note.parentId,
        restrictionPeriodId: note.restrictionPeriodId,
        mentions: deleted ? [] : note.mentions.map((m) => ({ id: m.user.id, name: m.user.name })),
        refs,
        replies,
        canEdit: canEditNote(note, viewer, blocked),
        canDelete: canDeleteNote(note, viewer, blocked),
        canReply: !deleted && blocked === null && note.parentId === null,
      };
    };

    return rows.map((row) => {
      const replies = (row.replies ?? []).map((reply) => mapOne(reply, []));
      return mapOne(row, replies);
    });
  }
}
