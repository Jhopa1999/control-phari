import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { Prisma } from '../../../generated/prisma/client';
import type { MeetingModel } from '../../../generated/prisma/models/Meeting';
import { AuditService } from '../../audit/audit.service';
import { CurrentActor } from '../../auth/current-actor';
import { RoleCode } from '../../auth/role-code';
import {
  NotificationService,
  NotificationType,
} from '../../notification/notification.service';
import {
  CoordinationScopeService,
  PARTICIPANT_NOT_IN_PROCESS_MESSAGE,
} from '../coordination-scope.service';
import { dateStringToDate, dateToString } from '../date';
import { localToday } from '../local-day';
import { OPEN_COMMITMENT_STATES, dueStatusOf } from '../commitment/commitment-due';
import {
  CommitmentFollowUpItemDto,
  ListMeetingCommitmentsOpenDto,
  MeetingCommitmentsOpenDto,
} from './dto/meeting-commitments-open.dto';
import { RecordState } from '../record-state';
import {
  loadRelatedRequests,
  relatedRequestIdOf,
  relatedRequestSearchClauses,
  type RelatedRequestInfo,
} from '../related-request';
import {
  buildPageResult,
  normalizeSearch,
  resolvePage,
  type PageResult,
} from '../../../common/pagination/pagination';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { ListMeetingsDto } from './dto/list-meetings.dto';
import { MeetingResponseDto } from './dto/meeting-response.dto';
import { DONE_COMMITMENT_STATES, isMinutesClosed, meetingEndTimeOf } from './minutes';

const COMMITMENT_SELECT = {
  id: true,
  title: true,
  state: true,
  dueDate: true,
  assignedUserId: true,
  responsibleUserId: true,
  expectedResult: true,
  result: true,
  blockers: true,
  assigned: { select: { name: true } },
  responsible: { select: { name: true } },
} as const;

/** Tope de compromisos devueltos por el seguimiento de mis reuniones. */
const COMMITMENTS_OPEN_LIMIT = 500;

const MEETING_INCLUDE = {
  process: { select: { name: true } },
  responsible: { select: { name: true } },
  participants: { select: { userId: true, user: { select: { name: true } } } },
  commitments: {
    select: COMMITMENT_SELECT,
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.MeetingInclude;

/** Reunion con sus participantes y compromisos (para el mapeo de respuesta). */
export type MeetingWithRelations = Prisma.MeetingGetPayload<{ include: typeof MEETING_INCLUDE }>;

/**
 * Lógica de reuniones y su ACTA (design §2.2/§4 + unificación con compromisos).
 * El acta nace abierta (BORRADOR); se cierra (COMPLETADO) y desde entonces no se
 * modifica ni se le agregan compromisos; puede reabrirla el líder del proceso o
 * el jefe de área. Los compromisos del acta se devuelven con la reunión.
 * Participantes N:M limitados al alcance. Mutación + AuditEvent en la MISMA
 * `$transaction` (objectType MEETING).
 */
@Injectable()
export class MeetingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: CoordinationScopeService,
    private readonly notifications: NotificationService,
  ) {}

  private snapshot(
    row: MeetingModel,
    participantUserIds: string[],
  ): Prisma.InputJsonValue {
    return {
      id: row.id,
      processId: row.processId,
      title: row.title,
      state: row.state,
      meetingDate: dateToString(row.meetingDate),
      meetingTime: row.meetingTime,
      durationMinutes: row.durationMinutes,
      responsibleUserId: row.responsibleUserId,
      relatedRequestId: row.relatedRequestId,
      relatedProjectRequestId: row.relatedProjectRequestId,
      agenda: row.agenda,
      decisions: row.decisions,
      notes: row.notes,
      participantUserIds,
      externalParticipants: row.externalParticipants,
    };
  }

  /** Respuesta de una sola acta, con el código y título de su solicitud relacionada. */
  private async respond(row: MeetingWithRelations, actor: CurrentActor): Promise<MeetingResponseDto> {
    return this.toResponse(row, actor, await loadRelatedRequests(this.prisma, actor, [row]));
  }

  private toResponse(
    row: MeetingWithRelations,
    actor: CurrentActor,
    related: ReadonlyMap<string, RelatedRequestInfo>,
  ): MeetingResponseDto {
    const today = localToday();
    const requestId = relatedRequestIdOf(row);
    const request = requestId ? related.get(requestId) : undefined;
    return {
      id: row.id,
      processId: row.processId,
      processName: row.process.name,
      title: row.title,
      state: row.state,
      meetingDate: dateToString(row.meetingDate),
      meetingTime: row.meetingTime,
      durationMinutes: row.durationMinutes,
      meetingEndTime: meetingEndTimeOf(row.meetingTime, row.durationMinutes),
      participantUserIds: row.participants.map((p) => p.userId),
      participants: row.participants
        .map((p) => ({ id: p.userId, name: p.user.name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      externalParticipants: row.externalParticipants,
      viewerCanEdit: this.canEditMinutes(actor, row),
      responsibleUserId: row.responsibleUserId,
      responsibleUserName: row.responsible?.name ?? null,
      relatedRequestId: row.relatedRequestId,
      relatedProjectRequestId: row.relatedProjectRequestId,
      relatedRequestCode: request?.code ?? null,
      relatedRequestTitle: request?.title ?? null,
      agenda: row.agenda,
      decisions: row.decisions,
      notes: row.notes,
      closed: isMinutesClosed(row.state),
      minutesSentAt: row.minutesSentAt,
      minutesSentCount: row.minutesSentCount,
      commitmentsTotal: row.commitments.length,
      commitmentsOpen: row.commitments.filter((c) => !DONE_COMMITMENT_STATES.has(c.state)).length,
      commitments: row.commitments.map((c) => {
        const due = dueStatusOf(c.dueDate, c.state, today);
        return {
          id: c.id,
          title: c.title,
          state: c.state,
          dueDate: dateToString(c.dueDate),
          assignedUserId: c.assignedUserId,
          responsibleUserId: c.responsibleUserId,
          expectedResult: c.expectedResult,
          result: c.result,
          blockers: c.blockers,
          assignedUserName: c.assigned?.name ?? null,
          responsibleUserName: c.responsible?.name ?? null,
          dueStatus: due.status,
          daysToDue: due.daysToDue,
        };
      }),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }


  /**
   * Los participantes pueden ser cualquier persona activa de GIBO, sea o no del
   * proceso de la reunión (p. ej. coordinación multiproceso). Inexistente o
   * inactiva -> 400. Los que no existen en GIBO van como texto
   * (`externalParticipants`).
   */
  private async assertParticipantsActive(userIds: string[]): Promise<void> {
    await this.scope.assertUsersActive(userIds, PARTICIPANT_NOT_IN_PROCESS_MESSAGE);
  }

  /** Nombres externos limpios: sin vacíos ni repetidos (sin distinguir mayúsculas). */
  private cleanExternal(names: string[] | undefined): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of names ?? []) {
      const name = raw.trim().replace(/\s+/g, ' ');
      const key = name.toLocaleLowerCase('es');
      if (name === '' || seen.has(key)) continue;
      seen.add(key);
      out.push(name);
    }
    return out;
  }
  /** Avisa a las personas incluidas como participantes (no al autor). */
  private async notifyParticipants(
    actor: CurrentActor,
    row: MeetingWithRelations,
    userIds: string[],
  ): Promise<void> {
    if (userIds.length === 0) return;
    await this.notifications.notify({
      userIds,
      excludeUserId: actor.userId,
      type: NotificationType.MEETING_PARTICIPANT_ADDED,
      title: 'Te incluyeron en una reunión',
      message: `Participas en «${row.title}» (${dateToString(row.meetingDate)}). Puedes leer el acta completa.`,
      link: `/seguimiento/reuniones?meetingId=${encodeURIComponent(row.id)}`,
    });
  }
  /**
   * Edita el contenido del acta quien la dirige: responsable, líder del proceso
   * o jefe de área. Los demás participantes la leen y trabajan sus compromisos.
   */
  canEditMinutes(actor: CurrentActor, row: MeetingModel): boolean {
    return (
      row.responsibleUserId === actor.userId ||
      this.isManager(actor, row.processId)
    );
  }
  async requireInScope(
    actor: CurrentActor,
    id: string,
  ): Promise<MeetingWithRelations> {
    const row = await this.prisma.meeting.findFirst({
      where: { AND: [{ id }, this.scope.meetingWhere(actor)] },
      include: MEETING_INCLUDE,
    });
    if (!row) {
      throw new NotFoundException('No se encontró la reunión.');
    }
    return row;
  }

  /** Jefe de área o líder del proceso de la reunión. */
  private isManager(actor: CurrentActor, processId: string): boolean {
    return (
      actor.isJefeArea ||
      actor.grants.some(
        (g) => g.roleCode === RoleCode.LIDER_PROCESO && g.processId === processId,
      )
    );
  }

  private assertOpen(row: MeetingModel): void {
    if (isMinutesClosed(row.state)) {
      throw new ConflictException(
        'El acta está cerrada y no admite cambios. Reábrela si necesitas modificarla.',
      );
    }
  }

  async list(
    actor: CurrentActor,
    filters: ListMeetingsDto,
  ): Promise<PageResult<MeetingResponseDto>> {
    const where: Prisma.MeetingWhereInput = {
      AND: [this.scope.meetingWhere(actor)],
    };
    const and = where.AND as Prisma.MeetingWhereInput[];
    if (filters.processId !== undefined) {
      and.push({ processId: filters.processId });
    }
    if (filters.state !== undefined) {
      and.push({ state: filters.state });
    }
    if (filters.open === true) {
      and.push({ state: { notIn: [RecordState.COMPLETADO, RecordState.ARCHIVADO] } });
    } else if (filters.open === false) {
      and.push({ state: { in: [RecordState.COMPLETADO, RecordState.ARCHIVADO] } });
    }
    if (filters.requestId !== undefined) {
      and.push({
        OR: [
          { relatedRequestId: filters.requestId },
          { relatedProjectRequestId: filters.requestId },
        ],
      });
    }
    const q = normalizeSearch(filters.q);
    if (q !== undefined) {
      and.push({
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { responsible: { is: { name: { contains: q, mode: 'insensitive' } } } },
          ...relatedRequestSearchClauses(actor, q),
        ],
      });
    }

    const window = resolvePage(filters);
    const dir = filters.dir ?? 'desc';
    const [rows, total] = await Promise.all([
      this.prisma.meeting.findMany({
        where,
        include: MEETING_INCLUDE,
        orderBy: [{ meetingDate: dir }, { createdAt: 'desc' }, { id: 'asc' }],
        skip: window.skip,
        take: window.take,
      }),
      this.prisma.meeting.count({ where }),
    ]);
    const related = await loadRelatedRequests(this.prisma, actor, rows);
    return buildPageResult(
      rows.map((row) => this.toResponse(row, actor, related)),
      total,
      window,
    );
  }

  /**
   * «Compromisos abiertos de mis reuniones»: compromisos EN_CURSO/BLOQUEADO cuya
   * reunión de origen tiene al actor como responsable. No amplía la visibilidad:
   * cada persona ve el seguimiento de sus propias reuniones.
   */
  async commitmentsOpen(
    actor: CurrentActor,
    filters: ListMeetingCommitmentsOpenDto,
  ): Promise<MeetingCommitmentsOpenDto> {
    const and: Prisma.CommitmentWhereInput[] = [
      { state: { in: [...OPEN_COMMITMENT_STATES] } },
      { sourceMeeting: { is: { responsibleUserId: actor.userId } } },
    ];
    if (filters.assignedUserId !== undefined) and.push({ assignedUserId: filters.assignedUserId });
    if (filters.meetingId !== undefined) and.push({ sourceMeetingId: filters.meetingId });
    if (filters.processId !== undefined) and.push({ processId: filters.processId });

    const rows = await this.prisma.commitment.findMany({
      where: { AND: and },
      include: {
        sourceMeeting: { select: { id: true, title: true, meetingDate: true } },
        assigned: { select: { name: true } },
        responsible: { select: { name: true } },
        process: { select: { name: true } },
      },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    });

    const today = localToday();
    const counts = { total: 0, vencido: 0, venceHoy: 0, proximo: 0, aTiempo: 0 };
    const items: CommitmentFollowUpItemDto[] = [];
    for (const row of rows) {
      const due = dueStatusOf(row.dueDate, row.state, today);
      if (!due.status || !row.sourceMeeting) continue;
      if (filters.dueStatus !== undefined && filters.dueStatus !== due.status) continue;
      counts.total += 1;
      if (due.status === 'VENCIDO') counts.vencido += 1;
      else if (due.status === 'VENCE_HOY') counts.venceHoy += 1;
      else if (due.status === 'PROXIMO') counts.proximo += 1;
      else counts.aTiempo += 1;
      items.push({
        id: row.id,
        title: row.title,
        state: row.state,
        dueDate: dateToString(row.dueDate),
        dueStatus: due.status,
        daysToDue: due.daysToDue as number,
        assignedUserId: row.assignedUserId,
        assignedUserName: row.assigned?.name ?? row.responsible?.name ?? null,
        meetingId: row.sourceMeeting.id,
        meetingTitle: row.sourceMeeting.title,
        meetingDate: dateToString(row.sourceMeeting.meetingDate),
        processId: row.processId,
        processName: row.process.name,
        expectedResult: row.expectedResult,
        blockers: row.blockers,
      });
    }
    return {
      counts,
      truncated: items.length > COMMITMENTS_OPEN_LIMIT,
      items: items.slice(0, COMMITMENTS_OPEN_LIMIT),
    };
  }

  async get(actor: CurrentActor, id: string): Promise<MeetingResponseDto> {
    const row = await this.requireInScope(actor, id);
    return this.respond(row, actor);
  }

  async create(
    actor: CurrentActor,
    dto: CreateMeetingDto,
  ): Promise<MeetingResponseDto> {
    const meetingDate = dateStringToDate(dto.meetingDate);
    await this.scope.assertActorInProcess(actor, dto.processId);
    await this.scope.assertPeopleInProcess(dto.processId, [dto.responsibleUserId]);
    // Sin responsable indicado, quien crea el acta lo es: así el integrante no
    // pierde de vista su propia acta (su alcance es «participante o responsable»).
    // Si quien crea no pertenece al proceso como miembro (p. ej. un jefe), el
    // acta queda sin responsable: el jefe y los líderes del proceso ya la ven.
    const responsibleUserId =
      dto.responsibleUserId ??
      ((await this.scope.isPersonInProcess(dto.processId, actor.userId))
        ? actor.userId
        : undefined);
    // De-duplicar por si el cliente repite. Quien crea puede invitar a cualquier
    // persona del proceso, también a un integrante.
    const uniqueIds = Array.from(new Set(dto.participantUserIds ?? []));
    await this.assertParticipantsActive(uniqueIds);
    const externalParticipants = this.cleanExternal(dto.externalParticipants);
    for (const requestId of [dto.relatedRequestId, dto.relatedProjectRequestId]) {
      if (requestId) await this.scope.assertRequestVisible(actor, requestId);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.meeting.create({
        data: {
          processId: dto.processId,
          title: dto.title,
          meetingDate,
          ...(dto.meetingTime !== undefined
            ? { meetingTime: dto.meetingTime }
            : {}),
          ...(dto.durationMinutes !== undefined
            ? { durationMinutes: dto.durationMinutes }
            : {}),
          ...(responsibleUserId !== undefined ? { responsibleUserId } : {}),
          ...(dto.relatedRequestId !== undefined
            ? { relatedRequestId: dto.relatedRequestId }
            : {}),
          ...(dto.relatedProjectRequestId !== undefined
            ? { relatedProjectRequestId: dto.relatedProjectRequestId }
            : {}),
          ...(dto.agenda !== undefined ? { agenda: dto.agenda } : {}),
          ...(dto.decisions !== undefined ? { decisions: dto.decisions } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(externalParticipants.length > 0 ? { externalParticipants } : {}),
          ...(uniqueIds.length > 0
            ? {
                participants: {
                  create: uniqueIds.map((userId) => ({ userId })),
                },
              }
            : {}),
        },
        include: MEETING_INCLUDE,
      });

      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'CREATE',
        objectType: 'MEETING',
        objectId: row.id,
        scopeProcessId: row.processId,
        before: null,
        after: this.snapshot(
          row,
          row.participants.map((p) => p.userId),
        ),
      });

      return row;
    });

    await this.notifyParticipants(actor, created, uniqueIds);
    return this.respond(created, actor);
  }

  async update(
    actor: CurrentActor,
    id: string,
    dto: UpdateMeetingDto,
  ): Promise<MeetingResponseDto> {
    const existing = await this.requireInScope(actor, id);
    // El acta cerrada es un registro: se reabre explícitamente (POST /reopen).
    // Única excepción: completar la duración (actas cerradas antes de que existiera).
    if (isMinutesClosed(existing.state)) {
      const changed = Object.entries(dto).filter(([, v]) => v !== undefined);
      const onlyDuration =
        changed.length === 1 && changed[0][0] === 'durationMinutes';
      if (!onlyDuration) {
        this.assertOpen(existing);
      }
      if (dto.durationMinutes === null) {
        throw new BadRequestException(
          'No se puede quitar la duración de un acta cerrada.',
        );
      }
      if (
        existing.responsibleUserId !== actor.userId &&
        !this.isManager(actor, existing.processId)
      ) {
        throw new ForbiddenException(
          'Solo el responsable de la reunión, el líder del proceso o el jefe de área pueden ajustar la duración de un acta cerrada.',
        );
      }
    } else if (!this.canEditMinutes(actor, existing)) {
      throw new ForbiddenException(
        'Solo el responsable de la reunión, el líder del proceso o el jefe de área pueden editar el acta. Como participante puedes leerla y completar tus compromisos.',
      );
    }
    if (dto.state !== undefined && isMinutesClosed(dto.state)) {
      throw new BadRequestException(
        'Para cerrar el acta usa la acción «Cerrar acta».',
      );
    }
    const meetingDate =
      dto.meetingDate !== undefined
        ? dateStringToDate(dto.meetingDate)
        : undefined;

    // Solo se valida si el responsable cambia (reenviar el guardado no debe bloquear).
    await this.scope.assertPeopleInProcess(existing.processId, [
      dto.responsibleUserId !== existing.responsibleUserId ? dto.responsibleUserId : undefined,
    ]);
    if (dto.relatedRequestId && dto.relatedRequestId !== existing.relatedRequestId) {
      await this.scope.assertRequestVisible(actor, dto.relatedRequestId);
    }
    if (
      dto.relatedProjectRequestId &&
      dto.relatedProjectRequestId !== existing.relatedProjectRequestId
    ) {
      await this.scope.assertRequestVisible(actor, dto.relatedProjectRequestId);
    }
    let uniqueIds: string[] | undefined;
    let addedIds: string[] = [];
    if (dto.participantUserIds !== undefined) {
      uniqueIds = Array.from(new Set(dto.participantUserIds));
      // Solo se validan las personas nuevas: quien ya participa no bloquea el
      // guardado aunque haya dejado el proceso.
      const current = new Set(existing.participants.map((p) => p.userId));
      addedIds = uniqueIds.filter((id) => !current.has(id));
      await this.assertParticipantsActive(addedIds);
    }
    const externalParticipants =
      dto.externalParticipants !== undefined
        ? this.cleanExternal(dto.externalParticipants)
        : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (uniqueIds !== undefined) {
        // Reemplazo del set de participantes (design §3).
        await tx.meetingParticipant.deleteMany({ where: { meetingId: id } });
        if (uniqueIds.length > 0) {
          await tx.meetingParticipant.createMany({
            data: uniqueIds.map((userId) => ({ meetingId: id, userId })),
          });
        }
      }

      const row = await tx.meeting.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.state !== undefined ? { state: dto.state } : {}),
          ...(meetingDate !== undefined ? { meetingDate } : {}),
          ...(dto.meetingTime !== undefined
            ? { meetingTime: dto.meetingTime }
            : {}),
          ...(dto.durationMinutes !== undefined
            ? { durationMinutes: dto.durationMinutes }
            : {}),
          ...(dto.responsibleUserId !== undefined
            ? { responsibleUserId: dto.responsibleUserId }
            : {}),
          ...(dto.relatedRequestId !== undefined
            ? { relatedRequestId: dto.relatedRequestId }
            : {}),
          ...(dto.relatedProjectRequestId !== undefined
            ? { relatedProjectRequestId: dto.relatedProjectRequestId }
            : {}),
          ...(dto.agenda !== undefined ? { agenda: dto.agenda } : {}),
          ...(dto.decisions !== undefined ? { decisions: dto.decisions } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(externalParticipants !== undefined ? { externalParticipants } : {}),
        },
        include: MEETING_INCLUDE,
      });

      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'MEETING',
        objectId: row.id,
        scopeProcessId: row.processId,
        before: this.snapshot(
          existing,
          existing.participants.map((p) => p.userId),
        ),
        after: this.snapshot(
          row,
          row.participants.map((p) => p.userId),
        ),
      });

      return row;
    });

    await this.notifyParticipants(actor, updated, addedIds);
    return this.respond(updated, actor);
  }

  /**
   * Cierra el acta (BORRADOR/EN_CURSO -> COMPLETADO). Lo hace el responsable de
   * la reunión, el líder del proceso o el jefe de área. Exige que el acta tenga
   * registrado algo de lo acordado: decisiones o al menos un compromiso.
   */
  async close(actor: CurrentActor, id: string): Promise<MeetingResponseDto> {
    const existing = await this.requireInScope(actor, id);
    this.assertOpen(existing);
    if (
      existing.responsibleUserId !== actor.userId &&
      !this.isManager(actor, existing.processId)
    ) {
      throw new ForbiddenException(
        'Solo el responsable de la reunión, el líder del proceso o el jefe de área pueden cerrar el acta.',
      );
    }
    if (existing.durationMinutes === null || existing.durationMinutes === undefined) {
      throw new BadRequestException(
        'Indica la duración de la reunión antes de cerrar el acta.',
      );
    }
    if (!existing.decisions?.trim() && existing.commitments.length === 0) {
      throw new ConflictException(
        'Registra las decisiones o al menos un compromiso antes de cerrar el acta.',
      );
    }
    return this.setState(actor, existing, RecordState.COMPLETADO);
  }

  /** Reabre un acta cerrada (-> BORRADOR). Solo líder del proceso o jefe de área. */
  async reopen(actor: CurrentActor, id: string): Promise<MeetingResponseDto> {
    const existing = await this.requireInScope(actor, id);
    if (!isMinutesClosed(existing.state)) {
      throw new ConflictException('El acta ya está abierta.');
    }
    if (!this.isManager(actor, existing.processId)) {
      throw new ForbiddenException(
        'Solo el líder del proceso o el jefe de área pueden reabrir un acta.',
      );
    }
    return this.setState(actor, existing, RecordState.BORRADOR);
  }

  private async setState(
    actor: CurrentActor,
    existing: MeetingWithRelations,
    state: RecordState,
  ): Promise<MeetingResponseDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.meeting.update({
        where: { id: existing.id },
        data: { state },
        include: MEETING_INCLUDE,
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'MEETING',
        objectId: row.id,
        scopeProcessId: row.processId,
        before: { state: existing.state },
        after: { state: row.state },
      });
      return row;
    });
    return this.respond(updated, actor);
  }

  async remove(actor: CurrentActor, id: string): Promise<void> {
    const existing = await this.requireInScope(actor, id);
    this.assertOpen(existing);
    if (!this.canEditMinutes(actor, existing)) {
      throw new ForbiddenException(
        'Solo el responsable de la reunión, el líder del proceso o el jefe de área pueden eliminar el acta.',
      );
    }
    if (existing.commitments.length > 0) {
      throw new ConflictException(
        'No se puede eliminar un acta con compromisos registrados; elimina o reasigna primero sus compromisos.',
      );
    }

    const registered = await this.prisma.dailyLogSuggestionLink.count({
      where: { meetingId: id },
    });
    if (registered > 0) {
      throw new ConflictException(
        'La reunión tiene tiempo registrado en una bitácora.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Cascade de participantes por el schema (onDelete: Cascade).
      await tx.meeting.delete({ where: { id } });

      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'DELETE',
        objectType: 'MEETING',
        objectId: existing.id,
        scopeProcessId: existing.processId,
        before: this.snapshot(
          existing,
          existing.participants.map((p) => p.userId),
        ),
        after: null,
      });
    });
  }
}
