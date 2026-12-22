import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CurrentActor } from '../auth/current-actor';
import {
  NotificationService,
  NotificationType,
} from '../notification/notification.service';
import { entityRef } from '../notification/notification-text';
import { formatDocumentCode } from '../plan/visible-code';
import { RequestState } from '../request/request-state';
import {
  CIERRE_PARAM_CATALOG,
  CIERRE_PARAM_CODES,
  ClosureFileParams,
  parseArchivoMaxMb,
  parseTiposArchivo,
} from './closure-params';
import {
  RequirementStatus,
  applicableRequirements,
  pickRequirementDocument,
  requirementBlocker,
  requirementStatusFor,
  requirementsProgress,
} from './closure-requirements';
import {
  ClosureChecklistDto,
  ClosureRequirementItemDto,
  PendingClosureDocumentsDto,
  PendingClosureDocumentsProjectDto,
} from './dto/closure-requirement.dto';

/** Solicitud mínima que necesita el checklist. */
export interface ChecklistRequest {
  id: string;
  code: string;
  mainProcessId: string | null;
  operationalState: string;
  assetId: string | null;
}

/**
 * Lectura de los documentos requeridos de un proyecto (BL-099): resuelve qué
 * exige el proyecto (base ∪ proceso principal ∪ procesos participantes, con las
 * exclusiones), lo cruza con los documentos ligados y calcula estado y
 * progreso. No aplica alcance: quien lo llama ya resolvió la solicitud.
 */
@Injectable()
export class ClosureRequirementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  /** Parámetros de archivo de la maestra CIERRE_PARAM (con valores por defecto). */
  async fileParams(): Promise<ClosureFileParams> {
    const rows = await this.prisma.catalogItem.findMany({
      where: {
        catalog: CIERRE_PARAM_CATALOG,
        active: true,
        code: { in: Object.values(CIERRE_PARAM_CODES) },
      },
      select: { code: true, label: true },
    });
    const byCode = new Map(rows.map((r) => [r.code, r.label]));
    return {
      maxMb: parseArchivoMaxMb(byCode.get(CIERRE_PARAM_CODES.archivoMaxMb)),
      allowedExtensions: parseTiposArchivo(byCode.get(CIERRE_PARAM_CODES.tiposArchivo)),
    };
  }

  /** Procesos involucrados: el principal y los participantes, sin duplicados. */
  async involvedProcessIds(
    requestId: string,
    mainProcessId: string | null,
  ): Promise<string[]> {
    const participants = await this.prisma.requestParticipant.findMany({
      where: { requestId },
      select: { processId: true },
    });
    const ids = new Set<string>(participants.map((p) => p.processId));
    if (mainProcessId) ids.add(mainProcessId);
    return [...ids];
  }

  /** Requisitos activos que exige el proyecto (sin documentos). */
  async applicableFor(requestId: string, mainProcessId: string | null) {
    const [rows, involved] = await Promise.all([
      this.prisma.closureDocumentRequirement.findMany({
        where: { active: true },
        include: { exclusions: { select: { processId: true } } },
        orderBy: [{ scope: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.involvedProcessIds(requestId, mainProcessId),
    ]);
    const withExcluded = rows.map((r) => ({
      ...r,
      excludedProcessIds: r.exclusions.map((e) => e.processId),
    }));
    return applicableRequirements(withExcluded, involved);
  }

  /** Checklist del proyecto: requisitos, documento ligado, estado y progreso. */
  async checklist(request: ChecklistRequest): Promise<ClosureChecklistDto> {
    const applicable = await this.applicableFor(request.id, request.mainProcessId);
    const documents = await this.prisma.document.findMany({
      where: { requestId: request.id, requirementId: { not: null } },
      include: {
        currentVersion: {
          select: {
            id: true,
            versionNumber: true,
            kind: true,
            fileName: true,
            sizeBytes: true,
            linkUrl: true,
          },
        },
      },
    });

    // Un proyecto cerrado conserva a la vista los requisitos que cubrió, aunque
    // luego se hayan desactivado o dejado de aplicar.
    let requirements = applicable;
    if (request.operationalState === RequestState.CERRADA) {
      const known = new Set(applicable.map((r) => r.id));
      const extraIds = [
        ...new Set(documents.map((d) => d.requirementId as string)),
      ].filter((id) => !known.has(id));
      if (extraIds.length > 0) {
        const extra = await this.prisma.closureDocumentRequirement.findMany({
          where: { id: { in: extraIds } },
          include: { exclusions: { select: { processId: true } } },
        });
        requirements = [
          ...applicable,
          ...extra.map((r) => ({ ...r, excludedProcessIds: r.exclusions.map((e) => e.processId) })),
        ];
      }
    }

    const items: ClosureRequirementItemDto[] = requirements.map((req) => {
      const doc = pickRequirementDocument(
        documents.filter((d) => d.requirementId === req.id),
      );
      return {
        requirementId: req.id,
        name: req.name,
        instructions: req.instructions,
        scope: req.scope,
        processId: req.processId,
        hasGuide: req.guideFileKey !== null,
        guideFileName: req.guideFileName,
        status: requirementStatusFor(doc?.status ?? null),
        document: doc
          ? {
              id: doc.id,
              code: formatDocumentCode(doc.number),
              title: doc.title,
              status: doc.status,
              reviewReason: doc.reviewReason,
              versionId: doc.currentVersion?.id ?? null,
              versionNumber: doc.currentVersion?.versionNumber ?? null,
              kind: doc.currentVersion?.kind ?? null,
              fileName: doc.currentVersion?.fileName ?? null,
              sizeBytes: doc.currentVersion?.sizeBytes ?? null,
              linkUrl: doc.currentVersion?.linkUrl ?? null,
            }
          : null,
      };
    });

    return {
      requestId: request.id,
      requestCode: request.code,
      assetId: request.assetId,
      items,
      progress: requirementsProgress(items.map((i) => i.status as RequirementStatus)),
    };
  }

  /**
   * Documentos de cierre pendientes por proyecto, para «Mi trabajo». Lista lo
   * que a quien consulta le toca cargar o corregir: requisitos Pendiente,
   * Cargado o Rechazado (los aprobados y en aprobación no necesitan acción).
   * `ownProcessIds` null = ve todo (jefe de área); si no, de los requisitos de
   * proceso solo los de sus procesos, más los base.
   */
  async pendingDocuments(
    requests: ReadonlyArray<ChecklistRequest & { title: string }>,
    ownProcessIds: ReadonlySet<string> | null,
  ): Promise<PendingClosureDocumentsDto> {
    const projects: PendingClosureDocumentsProjectDto[] = [];
    for (const request of requests) {
      const checklist = await this.checklist(request);
      const items = checklist.items
        .filter((i) => i.status !== 'APROBADO' && i.status !== 'EN_APROBACION')
        .filter(
          (i) =>
            ownProcessIds === null ||
            i.scope === 'BASE' ||
            (i.processId !== null && ownProcessIds.has(i.processId)),
        )
        .map((i) => ({
          requirementId: i.requirementId,
          name: i.name,
          scope: i.scope,
          processId: i.processId,
          status: i.status,
          documentId: i.document?.id ?? null,
          reviewReason: i.status === 'RECHAZADO' ? (i.document?.reviewReason ?? null) : null,
        }))
        .sort((a, b) => Number(b.status === 'RECHAZADO') - Number(a.status === 'RECHAZADO'));
      if (items.length === 0) continue;
      projects.push({
        requestId: request.id,
        requestCode: request.code,
        requestTitle: request.title,
        hasRejected: checklist.items.some((i) => i.status === 'RECHAZADO'),
        progress: checklist.progress,
        items,
      });
    }
    projects.sort(
      (a, b) =>
        Number(b.hasRejected) - Number(a.hasRejected) ||
        a.progress.percent - b.progress.percent ||
        a.requestCode.localeCompare(b.requestCode),
    );
    return {
      totalDocuments: projects.reduce((n, p) => n + p.items.length, 0),
      projects,
    };
  }
  /** Bloqueos de cierre que nombran cada requisito sin aprobar. */
  blockers(items: ReadonlyArray<{ name: string; status: string }>): string[] {
    return items
      .map((i) => requirementBlocker(i.name, i.status as RequirementStatus))
      .filter((b): b is string => b !== null);
  }

  /**
   * Cuando se termina la última tarea y aún faltan documentos de cierre, avisa a
   * los líderes de los procesos involucrados con una notificación agrupada por
   * persona (una sola por líder mientras no la lea: «3 proyectos con
   * documentos de cierre pendientes»). Es un efecto secundario: no lanza.
   */
  async notifyDocsPending(
    actor: CurrentActor,
    request: ChecklistRequest & { title: string },
  ): Promise<void> {
    try {
      const checklist = await this.checklist(request);
      const missing = checklist.items.filter((i) => i.status !== 'APROBADO');
      if (missing.length === 0) return;
      const involved = await this.involvedProcessIds(request.id, request.mainProcessId);
      const leaders = new Set<string>();
      for (const processId of involved) {
        for (const id of await this.notifications.processLeaders(processId)) leaders.add(id);
      }
      const names = missing.map((m) => m.name).join(', ');
      const ref = entityRef(request.code, request.title);
      await this.notifications.notifyGrouped({
        userIds: leaders,
        excludeUserId: actor.userId,
        type: NotificationType.CLOSURE_DOCS_PENDING,
        linkPrefix: '/mi-trabajo?documentosCierre=1',
        link: `/mi-trabajo?documentosCierre=1&solicitud=${encodeURIComponent(request.id)}`,
        build: (count) => ({
          title: `${count} ${count === 1 ? 'proyecto con documentos' : 'proyectos con documentos'} de cierre pendientes`,
          message: `${ref}: terminaron las tareas y falta aprobar ${missing.length === 1 ? 'el documento' : 'los documentos'} ${names}.`,
        }),
      });
    } catch {
      // Efecto secundario: nunca revierte la acción de negocio.
    }
  }
}
