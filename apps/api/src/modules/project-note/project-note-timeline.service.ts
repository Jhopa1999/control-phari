import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import type { CurrentActor } from '../auth/current-actor';
import { collectReferencedIds } from '../plan/task/task-history';
import { readableRequestIds } from '../request/request-scope.service';
import type {
  ListRestrictionsDto,
  ListTimelineDto,
  RestrictionListDto,
  RestrictionPeriodDto,
  TimelineEventDto,
  TimelineItemDto,
  TimelinePageDto,
} from './dto/project-note.dto';
import {
  ProjectNoteAccessService,
  type RequestAccess,
} from './project-note-access.service';
import { NOTE_INCLUDE, ProjectNoteMapperService, type ProjectNoteRow } from './project-note-mapper.service';
import { ProjectNoteParamsService } from './project-note-params.service';
import { durationDays, writeBlockedReason } from './project-note-rules';
import {
  TIMELINE_INCLUDES,
  TIMELINE_PAGE_SIZE,
  type RestrictionClosedBy,
  type RestrictionOrigin,
  type TimelineInclude,
  type TimelineScope,
} from './project-note.constants';
import { describeAuditEvent } from './timeline-events';

/** Objeto cuya línea de tiempo se arma. */
interface Target {
  requestId: string;
  /** Tarea concreta (línea de tiempo de la tarea o filtro `taskId` de la solicitud). */
  taskId: string | null;
  /** Línea de tiempo de la tarea: no incluye lo propio de la solicitud. */
  taskOnly: boolean;
  /** Incluye las tareas del plan (solicitud con `project+tasks`). */
  withTasks: boolean;
}

interface Entry {
  at: Date;
  key: string;
  build: () => TimelineItemDto;
  note?: ProjectNoteRow;
  reference?: boolean;
}

interface Cursor {
  at: Date;
  key: string;
}

type PeriodRow = Prisma.RestrictionPeriodGetPayload<{
  include: { startedBy: { select: { id: true; name: true } }; endedBy: { select: { id: true; name: true } } };
}>;

const PERIOD_INCLUDE = {
  startedBy: { select: { id: true, name: true } },
  endedBy: { select: { id: true, name: true } },
} satisfies Prisma.RestrictionPeriodInclude;

const AUDIT_BATCH = 100;
const PERIODS_MAX = 500;

/** Orden de la línea de tiempo: fecha descendente y, a igual fecha, clave descendente. */
function compareDesc(a: Cursor, b: Cursor): number {
  const diff = b.at.getTime() - a.at.getTime();
  if (diff !== 0) return diff;
  return a.key < b.key ? 1 : a.key > b.key ? -1 : 0;
}

function isBefore(entry: Cursor, cursor: Cursor | null): boolean {
  return cursor === null || compareDesc(entry, cursor) > 0;
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify({ a: cursor.at.toISOString(), k: cursor.key }), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string): Cursor {
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as { a?: unknown; k?: unknown };
    const at = typeof parsed.a === 'string' ? new Date(parsed.a) : null;
    if (!at || Number.isNaN(at.getTime()) || typeof parsed.k !== 'string' || parsed.k.length > 100) {
      throw new Error('cursor');
    }
    return { at, key: parsed.k };
  } catch {
    throw new BadRequestException('El cursor de paginación no es válido.');
  }
}

/** Lista de `include` -> conjunto; por defecto todo. */
export function parseIncludes(raw: string | undefined): Set<TimelineInclude> {
  if (raw === undefined || raw.trim() === '') return new Set(TIMELINE_INCLUDES);
  const result = new Set<TimelineInclude>();
  for (const token of raw.split(',').map((t) => t.trim().toLowerCase()).filter((t) => t !== '')) {
    if (!(TIMELINE_INCLUDES as readonly string[]).includes(token)) {
      throw new BadRequestException(
        `El valor «${token}» no es válido en «include». Usa notes, system o restrictions.`,
      );
    }
    result.add(token as TimelineInclude);
  }
  if (result.size === 0) return new Set(TIMELINE_INCLUDES);
  return result;
}

/**
 * Líneas de tiempo y periodos de restricción (BL-095, 4.2 y 4.3). Mezcla notas
 * (con sus respuestas), notas de otros objetos que citan este, eventos del
 * sistema derivados de la auditoría existente y la apertura y cierre de
 * periodos. Lectura: quien ve la solicitud (404 fuera de alcance). Las notas de
 * otros proyectos que citan este solo aparecen si quien lee puede ver el proyecto
 * de origen.
 */
@Injectable()
export class ProjectNoteTimelineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectNoteAccessService,
    private readonly mapper: ProjectNoteMapperService,
    private readonly params: ProjectNoteParamsService,
  ) {}

  // ----------------------------------------------------------- línea de tiempo

  async requestTimeline(actor: CurrentActor, requestId: string, query: ListTimelineDto): Promise<TimelinePageDto> {
    const request = await this.access.requireRequest(actor, requestId);
    const scope: TimelineScope = query.scope ?? 'project+tasks';
    if (query.taskId) await this.assertTaskInRequest(query.taskId, requestId);
    const target: Target = {
      requestId,
      taskId: query.taskId ?? null,
      taskOnly: false,
      withTasks: scope === 'project+tasks' && !query.taskId,
    };
    return this.timeline(actor, request, target, query);
  }

  async taskTimeline(actor: CurrentActor, taskId: string, query: ListTimelineDto): Promise<TimelinePageDto> {
    const task = await this.access.requireTask(actor, taskId);
    const target: Target = { requestId: task.request.id, taskId, taskOnly: true, withTasks: false };
    return this.timeline(actor, task.request, target, query);
  }

  private async timeline(
    actor: CurrentActor,
    request: RequestAccess,
    target: Target,
    query: ListTimelineDto,
  ): Promise<TimelinePageDto> {
    const includes = parseIncludes(query.include);
    const limit = query.limit ?? TIMELINE_PAGE_SIZE;
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const params = await this.params.get();
    const taskIds = await this.planTaskIds(target);
    const taskCodes = await this.taskCodes(target, taskIds);
    const entries: Entry[] = [];

    if (includes.has('notes')) {
      entries.push(...(await this.noteEntries(actor, target, taskIds, query.type, cursor, limit)));
    }
    if (includes.has('system')) {
      entries.push(...(await this.systemEntries(request, target, taskIds, taskCodes, cursor, limit)));
    }
    if (includes.has('restrictions')) {
      entries.push(...(await this.restrictionEntries(request, target, cursor)));
    }

    const ordered = entries.filter((e) => isBefore(e, cursor)).sort(compareDesc);
    const page = ordered.slice(0, limit);
    const hasMore = ordered.length > limit;

    // Las respuestas y el mapeo de notas se resuelven solo para la página devuelta.
    const roots = page.flatMap((e) => (e.note && e.note.parentId === null ? [e.note] : []));
    if (roots.length > 0) {
      const replies = await this.prisma.projectNote.findMany({
        where: { parentId: { in: roots.map((r) => r.id) } },
        include: NOTE_INCLUDE,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      for (const root of roots) root.replies = replies.filter((r) => r.parentId === root.id);
    }
    const noteRows = page.flatMap((e) => (e.note ? [e.note] : []));
    const viewer = this.mapper.viewerOf(actor, params.edicionMinutos);
    const dtos = await this.mapper.toDtos(actor, noteRows, viewer);
    const dtoById = new Map(dtos.map((d) => [d.id, d]));
    const items = page.map((entry) => {
      const item = entry.build();
      if (entry.note) {
        item.note = dtoById.get(entry.note.id);
        if (entry.reference) item.viaReference = true;
      }
      return item;
    });
    const last = page[page.length - 1];
    return {
      items,
      nextCursor: hasMore && last ? encodeCursor(last) : null,
      writeBlockedReason: writeBlockedReason(request),
      closingNoteRequired: params.cierreRestriccionObligatorio,
    };
  }

  // -------------------------------------------------------------------- notas

  private async noteEntries(
    actor: CurrentActor,
    target: Target,
    taskIds: string[],
    type: string | undefined,
    cursor: Cursor | null,
    limit: number,
  ): Promise<Entry[]> {
    const take = limit * 2 + 5;
    const dateFilter: Prisma.ProjectNoteWhereInput = cursor ? { createdAt: { lte: cursor.at } } : {};
    const typeFilter: Prisma.ProjectNoteWhereInput = type ? { type } : {};

    let own: Prisma.ProjectNoteWhereInput;
    if (target.taskOnly) own = { taskId: target.taskId };
    else if (target.taskId) own = { requestId: target.requestId, taskId: target.taskId };
    else if (target.withTasks) own = { requestId: target.requestId };
    else own = { requestId: target.requestId, taskId: null };

    const ownRows = await this.prisma.projectNote.findMany({
      where: { AND: [own, { parentId: null }, typeFilter, dateFilter] },
      include: NOTE_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });

    // Notas de otros objetos que citan este.
    const refOr: Prisma.ProjectNoteRefWhereInput[] = [];
    if (target.taskOnly) {
      refOr.push({ refTaskId: target.taskId });
    } else if (target.taskId) {
      refOr.push({ refTaskId: target.taskId });
    } else {
      refOr.push({ refRequestId: target.requestId });
      if (target.withTasks && taskIds.length > 0) refOr.push({ refTaskId: { in: taskIds } });
    }
    const refRows = await this.prisma.projectNote.findMany({
      where: {
        AND: [
          { refs: { some: { OR: refOr } } },
          { deletedAt: null },
          // NOT (task_id = x) descarta las filas con task_id nulo (lógica de tres valores de SQL): se pide
          // explícitamente «sin tarea o con otra tarea».
          target.taskOnly
            ? { OR: [{ taskId: null }, { taskId: { not: target.taskId as string } }] }
            : { NOT: { requestId: target.requestId } },
          typeFilter,
          dateFilter,
        ],
      },
      include: NOTE_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
    // Si la cita es de otro proyecto, solo se muestra a quien puede verlo.
    const readable = await readableRequestIds(this.prisma, actor, refRows.map((r) => r.requestId));
    const visibleRefs = refRows.filter((r) => readable.has(r.requestId) || r.requestId === target.requestId);

    const seen = new Set<string>();
    const result: Entry[] = [];
    const add = (row: ProjectNoteRow, reference: boolean): void => {
      if (seen.has(row.id)) return;
      seen.add(row.id);
      result.push({
        at: row.createdAt,
        key: row.id,
        note: row,
        reference,
        build: () => ({ key: `note:${row.id}`, kind: 'NOTE', at: row.createdAt }),
      });
    };
    for (const row of ownRows) add(row, false);
    for (const row of visibleRefs) add(row, true);
    return result;
  }

  // ----------------------------------------------------------------- sistema

  private async systemEntries(
    request: RequestAccess,
    target: Target,
    taskIds: string[],
    taskCodes: Map<string, string>,
    cursor: Cursor | null,
    limit: number,
  ): Promise<Entry[]> {
    const or = await this.auditFilters(target, taskIds);
    if (or.length === 0) return [];
    const seen = new Set<string>();
    const kept: Entry[] = [];
    let upper: Date | null = cursor ? cursor.at : null;

    for (let round = 0; round < 5; round += 1) {
      const rows = await this.prisma.auditEvent.findMany({
        where: { AND: [{ OR: or }, upper ? { createdAt: { lte: upper } } : {}] },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: AUDIT_BATCH,
        include: { actor: { select: { id: true, name: true } } },
      });
      const fresh = rows.filter((r) => !seen.has(r.id));
      for (const r of fresh) seen.add(r.id);
      if (fresh.length === 0) break;

      const { userIds, phaseIds } = collectReferencedIds(fresh);
      const [users, phases] = await Promise.all([
        userIds.length > 0
          ? this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } })
          : Promise.resolve([] as Array<{ id: string; name: string }>),
        phaseIds.length > 0
          ? this.prisma.planPhase.findMany({ where: { id: { in: phaseIds } }, select: { id: true, name: true } })
          : Promise.resolve([] as Array<{ id: string; name: string }>),
      ]);
      const userName = new Map(users.map((u) => [u.id, u.name]));
      const phaseName = new Map(phases.map((p) => [p.id, p.name]));
      for (const row of fresh) {
        const described = describeAuditEvent(row, {
          userName: (id) => userName.get(id) ?? null,
          phaseName: (id) => phaseName.get(id) ?? null,
        });
        if (!described) continue;
        const taskCode = row.objectType === 'TASK' ? (taskCodes.get(row.objectId) ?? null) : null;
        const event: TimelineEventDto = {
          id: row.id,
          category: described.category,
          text: described.text,
          actorUserId: row.actorUserId,
          actorName: row.actor?.name ?? null,
          requestCode: request.code,
          taskCode,
        };
        kept.push({
          at: row.createdAt,
          key: row.id,
          build: () => ({ key: `event:${row.id}`, kind: 'EVENT', at: row.createdAt, event }),
        });
      }
      const usable = kept.filter((e) => isBefore(e, cursor)).length;
      if (rows.length < AUDIT_BATCH || usable >= limit + 1) break;
      upper = rows[rows.length - 1].createdAt;
    }
    return kept;
  }

  /** Qué eventos de auditoría pertenecen a la línea de tiempo del objeto. */
  private async auditFilters(target: Target, taskIds: string[]): Promise<Prisma.AuditEventWhereInput[]> {
    const or: Prisma.AuditEventWhereInput[] = [];
    if (target.taskOnly || target.taskId) {
      or.push({ objectType: 'TASK', objectId: target.taskId as string });
      return or;
    }
    or.push({ objectType: 'REQUEST', objectId: target.requestId });
    const [plan, triages, priorities, approvals] = await Promise.all([
      this.prisma.plan.findFirst({ where: { requestId: target.requestId }, select: { id: true } }),
      this.prisma.triage.findMany({ where: { requestId: target.requestId }, select: { id: true } }),
      this.prisma.priorityEvaluation.findMany({ where: { requestId: target.requestId }, select: { id: true } }),
      this.prisma.approval.findMany({ where: { requestId: target.requestId }, select: { id: true } }),
    ]);
    if (plan) or.push({ objectType: 'PLAN', objectId: plan.id });
    if (triages.length > 0) or.push({ objectType: 'TRIAGE', objectId: { in: triages.map((t) => t.id) } });
    if (priorities.length > 0) {
      or.push({ objectType: 'PRIORITY_EVALUATION', objectId: { in: priorities.map((t) => t.id) } });
    }
    if (approvals.length > 0) or.push({ objectType: 'APPROVAL', objectId: { in: approvals.map((t) => t.id) } });
    if (target.withTasks && taskIds.length > 0) or.push({ objectType: 'TASK', objectId: { in: taskIds } });
    return or;
  }

  // ------------------------------------------------------------ restricciones

  private periodsWhere(target: Target): Prisma.RestrictionPeriodWhereInput {
    if (target.taskOnly) return { taskId: target.taskId };
    if (target.taskId) return { requestId: target.requestId, taskId: target.taskId };
    if (target.withTasks) return { requestId: target.requestId };
    return { requestId: target.requestId, taskId: null };
  }

  private async restrictionEntries(request: RequestAccess, target: Target, cursor: Cursor | null): Promise<Entry[]> {
    const rows = await this.prisma.restrictionPeriod.findMany({
      where: this.periodsWhere(target),
      include: PERIOD_INCLUDE,
      orderBy: { startedAt: 'desc' },
      take: PERIODS_MAX,
    });
    if (rows.length === 0) return [];
    const dtos = await this.periodDtos(request.code, rows);
    const byId = new Map(dtos.map((d) => [d.id, d]));
    const entries: Entry[] = [];
    for (const row of rows) {
      const period = byId.get(row.id) as RestrictionPeriodDto;
      const label = period.taskCode ? `la tarea ${period.taskCode}` : 'la solicitud';
      const opened: TimelineEventDto = {
        id: `${row.id}:open`,
        category: 'RESTRICCION',
        text: `Restricción abierta en ${label}: ${row.reason}`,
        actorUserId: row.startedByUserId,
        actorName: row.startedBy?.name ?? null,
        requestCode: request.code,
        taskCode: period.taskCode,
      };
      entries.push({
        at: row.startedAt,
        key: `${row.id}:open`,
        build: () => ({
          key: `restriction:${row.id}:open`,
          kind: 'RESTRICTION_OPENED',
          at: row.startedAt,
          event: opened,
          restriction: period,
        }),
      });
      if (row.endedAt) {
        const endedAt = row.endedAt;
        const how =
          row.closedBy === 'CAMBIO_ESTADO' ? ' (cerrada por cambio de estado)' : '';
        const closed: TimelineEventDto = {
          id: `${row.id}:close`,
          category: 'RESTRICCION',
          text: `Restricción cerrada en ${label} tras ${String(period.durationDays).replace('.', ',')} días${how}.`,
          actorUserId: row.endedByUserId,
          actorName: row.endedBy?.name ?? null,
          requestCode: request.code,
          taskCode: period.taskCode,
        };
        entries.push({
          at: endedAt,
          key: `${row.id}:close`,
          build: () => ({
            key: `restriction:${row.id}:close`,
            kind: 'RESTRICTION_CLOSED',
            at: endedAt,
            event: closed,
            restriction: period,
          }),
        });
      }
    }
    return entries.filter((e) => isBefore(e, cursor));
  }

  async requestRestrictions(
    actor: CurrentActor,
    requestId: string,
    query: ListRestrictionsDto,
  ): Promise<RestrictionListDto> {
    const request = await this.access.requireRequest(actor, requestId);
    const scope: TimelineScope = query.scope ?? 'project+tasks';
    const target: Target = { requestId, taskId: null, taskOnly: false, withTasks: scope === 'project+tasks' };
    return this.restrictionList(request, target, query.status ?? 'all');
  }

  async taskRestrictions(actor: CurrentActor, taskId: string, query: ListRestrictionsDto): Promise<RestrictionListDto> {
    const task = await this.access.requireTask(actor, taskId);
    const target: Target = { requestId: task.request.id, taskId, taskOnly: true, withTasks: false };
    return this.restrictionList(task.request, target, query.status ?? 'all');
  }

  private async restrictionList(
    request: RequestAccess,
    target: Target,
    status: 'all' | 'open' | 'closed',
  ): Promise<RestrictionListDto> {
    const rows = await this.prisma.restrictionPeriod.findMany({
      where: this.periodsWhere(target),
      include: PERIOD_INCLUDE,
      take: PERIODS_MAX,
    });
    const open = rows.filter((r) => r.endedAt === null).sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
    const closed = rows
      .filter((r) => r.endedAt !== null)
      .sort((a, b) => (b.endedAt as Date).getTime() - (a.endedAt as Date).getTime());
    const selected = status === 'open' ? open : status === 'closed' ? closed : [...open, ...closed];
    return { items: await this.periodDtos(request.code, selected), openCount: open.length };
  }

  /** Periodos -> DTO, con duración, conteo de notas de seguimiento y título de la tarea. */
  private async periodDtos(requestCode: string, rows: readonly PeriodRow[]): Promise<RestrictionPeriodDto[]> {
    if (rows.length === 0) return [];
    const now = new Date();
    const taskIds = [...new Set(rows.flatMap((r) => (r.taskId ? [r.taskId] : [])))];
    const [tasks, notes] = await Promise.all([
      taskIds.length > 0
        ? this.prisma.task.findMany({ where: { id: { in: taskIds } }, select: { id: true, title: true } })
        : Promise.resolve([] as Array<{ id: string; title: string }>),
      this.prisma.projectNote.findMany({
        where: { restrictionPeriodId: { in: rows.map((r) => r.id) }, deletedAt: null },
        select: { restrictionPeriodId: true, createdAt: true },
      }),
    ]);
    const titleById = new Map(tasks.map((t) => [t.id, t.title]));
    return rows.map((row) => {
      // La primera nota (el motivo) comparte la fecha de inicio: no es seguimiento.
      const follow = notes.filter((n) => n.restrictionPeriodId === row.id && n.createdAt > row.startedAt);
      const lastNoteAt = follow.reduce<Date | null>((acc, n) => (acc === null || n.createdAt > acc ? n.createdAt : acc), null);
      return {
        id: row.id,
        requestId: row.requestId,
        requestCode,
        taskId: row.taskId,
        taskCode: row.taskCode,
        taskTitle: row.taskId ? (titleById.get(row.taskId) ?? null) : null,
        taskDeleted: row.taskId !== null && !titleById.has(row.taskId),
        startedAt: row.startedAt,
        startedBy: row.startedBy ? { id: row.startedBy.id, name: row.startedBy.name } : null,
        reason: row.reason,
        endedAt: row.endedAt,
        endedBy: row.endedBy ? { id: row.endedBy.id, name: row.endedBy.name } : null,
        closingNote: row.closingNote,
        closedBy: (row.closedBy as RestrictionClosedBy | null) ?? null,
        origin: row.origin as RestrictionOrigin,
        open: row.endedAt === null,
        durationDays: durationDays(row.startedAt, row.endedAt, now),
        notesCount: follow.length,
        lastNoteAt,
      };
    });
  }

  // ---------------------------------------------------------------- auxiliares

  private async assertTaskInRequest(taskId: string, requestId: string): Promise<void> {
    const found = await this.prisma.task.count({
      where: { id: taskId, phase: { plan: { requestId } } },
    });
    if (found === 0) throw new BadRequestException('La tarea no pertenece al plan de esta solicitud.');
  }

  /** Tareas actuales del plan de la solicitud (solo cuando la línea de tiempo las incluye). */
  private async planTaskIds(target: Target): Promise<string[]> {
    if (target.taskOnly || target.taskId || !target.withTasks) return [];
    const tasks = await this.prisma.task.findMany({
      where: { phase: { plan: { requestId: target.requestId } } },
      select: { id: true },
    });
    return tasks.map((t) => t.id);
  }

  /** ID visible de las tareas cuyos eventos pueden aparecer. */
  private async taskCodes(target: Target, taskIds: string[]): Promise<Map<string, string>> {
    const ids = target.taskId ? [target.taskId] : taskIds;
    if (ids.length === 0) return new Map();
    const tasks = await this.prisma.task.findMany({
      where: { id: { in: ids } },
      select: { id: true, code: true },
    });
    return new Map(tasks.map((t) => [t.id, t.code]));
  }
}
