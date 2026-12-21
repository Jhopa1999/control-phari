import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { Prisma } from '../../../generated/prisma/client';
import type { AssetModel } from '../../../generated/prisma/models/Asset';
import type { DocumentModel } from '../../../generated/prisma/models/Document';
import type { DocumentVersionModel } from '../../../generated/prisma/models/DocumentVersion';
import { AuditService } from '../../audit/audit.service';
import { CurrentActor } from '../../auth/current-actor';
import { readableRequestIds } from '../../request/request-scope.service';
import { formatAssetCode, formatDocumentCode } from '../../plan/visible-code';
import { KnowledgeScopeService } from '../knowledge-scope.service';
import { DocumentStateService } from './document-state.service';
import { CLOSURE_DOC_CATEGORY, DocStatus } from './doc-status';
import {
  NotificationService,
  NotificationType,
} from '../../notification/notification.service';
import { ReviewDocumentDto } from './dto/review-document.dto';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { CreateDocumentVersionDto } from './dto/create-document-version.dto';
import { ListDocumentsDto } from './dto/list-documents.dto';
import { ChangeDocumentStatusDto } from './dto/change-document-status.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import { DocumentVersionResponseDto } from './dto/document-version-response.dto';
import { DocumentContentResponseDto } from './dto/document-content-response.dto';
import {
  PageResult,
  buildPageResult,
  normalizeSearch,
  resolveLegacyTakeWindow,
} from '../../../common/pagination/pagination';

/**
 * Include estándar de un documento: resumen de la versión vigente (sin
 * contenido) y, por BL-039, nombre del activo y código/título del proyecto con
 * `select` mínimo (una sola consulta por lista, sin 1+N).
 */
const DOCUMENT_INCLUDE = {
  currentVersion: {
    select: { id: true, versionNumber: true, authorUserId: true, createdAt: true },
  },
  asset: { select: { name: true, number: true } },
  request: { select: { code: true, title: true, deletedAt: true } },
} satisfies Prisma.DocumentInclude;

/** Documento con la version vigente embebida (sin contenido) y sus referencias. */
type AssetWithVisibilities = AssetModel & {
  visibilities: Array<{ processId: string }>;
};

type DocumentWithCurrent = DocumentModel & {
  currentVersion:
    | Pick<DocumentVersionModel, 'id' | 'versionNumber' | 'authorUserId' | 'createdAt'>
    | null;
  /** Nombre del activo y su número (de ahí sale assetCode). */
  asset: { name: string; number: number };
  request: { code: string; title: string; deletedAt: Date | null } | null;
};

/**
 * Logica de documentos y versiones (design §2/§3/§5). Documentos y versiones
 * heredan el alcance del activo (`Document.assetId` -> `Asset.processId`): toda
 * operacion resuelve primero el Asset con el alcance (404 fuera) y luego aplica
 * la autoridad por rol via `requireAssetWritable`. Versionado inmutable: editar
 * = crear una nueva version (AC-020), conservar la previa, mover SOLO el puntero
 * `currentVersionId`; crear version NO mueve `Document.status` (D6). Los
 * listados nunca incluyen el contenido. Mutacion + AuditEvent en la misma
 * transaccion (scopeProcessId = asset.processId).
 */
@Injectable()
export class DocumentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: KnowledgeScopeService,
    private readonly state: DocumentStateService,
    private readonly notifications: NotificationService,
  ) {}

  private documentSnapshot(row: DocumentModel): Prisma.InputJsonValue {
    return {
      id: row.id,
      assetId: row.assetId,
      title: row.title,
      categoryCode: row.categoryCode,
      status: row.status,
      currentVersionId: row.currentVersionId,
    };
  }

  private versionSnapshot(
    row: Pick<DocumentVersionModel, 'id' | 'documentId' | 'versionNumber' | 'authorUserId' | 'content'>,
  ): Prisma.InputJsonValue {
    // El contenido NO se guarda en auditoria (se referencia por id): solo el
    // numero de version y la longitud (design §5).
    return {
      id: row.id,
      documentId: row.documentId,
      versionNumber: row.versionNumber,
      authorUserId: row.authorUserId,
      contentLength: row.content.length,
    };
  }

  /** Respuestas con la solicitud resuelta según el alcance de solicitudes del actor. */
  private async toResponses(
    actor: CurrentActor,
    rows: DocumentWithCurrent[],
  ): Promise<DocumentResponseDto[]> {
    const readable = await readableRequestIds(
      this.prisma,
      actor,
      rows.map((row) => row.requestId),
    );
    return rows.map((row) => this.toResponse(row, readable));
  }

  private toResponse(
    row: DocumentWithCurrent,
    readable: ReadonlySet<string>,
  ): DocumentResponseDto {
    const request =
      row.request &&
      row.request.deletedAt === null &&
      row.requestId !== null &&
      readable.has(row.requestId)
        ? row.request
        : null;
    return {
      id: row.id,
      code: formatDocumentCode(row.number),
      assetId: row.assetId,
      assetName: row.asset.name,
      assetCode: formatAssetCode(row.asset.number),
      title: row.title,
      categoryCode: row.categoryCode,
      status: row.status,
      requestId: row.requestId,
      // Un proyecto eliminado o fuera del alcance del actor no se nombra
      // («No disponible» en la web).
      requestCode: request?.code ?? null,
      requestTitle: request?.title ?? null,
      submittedAt: row.submittedAt,
      submittedByUserId: row.submittedByUserId,
      reviewedAt: row.reviewedAt,
      reviewedByUserId: row.reviewedByUserId,
      reviewReason: row.reviewReason,
      currentVersion: row.currentVersion
        ? {
            id: row.currentVersion.id,
            versionNumber: row.currentVersion.versionNumber,
            authorUserId: row.currentVersion.authorUserId,
            createdAt: row.currentVersion.createdAt,
          }
        : null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private versionToResponse(
    row: DocumentVersionModel,
  ): DocumentVersionResponseDto {
    return {
      id: row.id,
      documentId: row.documentId,
      versionNumber: row.versionNumber,
      authorUserId: row.authorUserId,
      createdAt: row.createdAt,
    };
  }

  /**
   * La categoría, si llega, debe existir y estar activa en la maestra
   * DOC_CATEGORY (400 si no). Solo se valida lo que llega: la categoría ya
   * guardada en un documento no se revalida.
   */
  private async assertCategory(code: string | null | undefined): Promise<void> {
    if (code === undefined || code === null) return;
    const item = await this.prisma.catalogItem.findFirst({
      where: { catalog: 'DOC_CATEGORY', code, active: true },
      select: { id: true },
    });
    if (!item) {
      throw new BadRequestException(
        'La categoría del documento no existe o está inactiva.',
      );
    }
  }

  /** Resuelve el activo del documento aplicando el alcance de lectura (404 fuera). */
  private async requireAssetInScope(
    actor: CurrentActor,
    assetId: string,
  ): Promise<AssetWithVisibilities> {
    const asset = await this.prisma.asset.findFirst({
      where: { AND: [{ id: assetId }, this.scope.assetScopeWhere(actor)] },
      include: { visibilities: { select: { processId: true } } },
    });
    if (!asset) {
      throw new NotFoundException('No se encontró el activo.');
    }
    return asset;
  }

  /** Resuelve un documento en alcance (via su activo) con la version vigente. */
  private async requireDocumentInScope(
    actor: CurrentActor,
    id: string,
  ): Promise<{ document: DocumentWithCurrent; asset: AssetWithVisibilities }> {
    const document = await this.prisma.document.findFirst({
      where: {
        AND: [{ id }, { asset: this.scope.assetScopeWhere(actor) }],
      },
      include: DOCUMENT_INCLUDE,
    });
    if (!document) {
      throw new NotFoundException('No se encontró el documento.');
    }
    const asset = await this.prisma.asset.findFirst({
      where: { id: document.assetId },
      include: { visibilities: { select: { processId: true } } },
    });
    if (!asset) {
      // El activo siempre existe (FK requerida); defensivo.
      throw new NotFoundException('No se encontró el documento.');
    }
    return { document, asset };
  }

  async list(
    actor: CurrentActor,
    filters: ListDocumentsDto,
  ): Promise<PageResult<DocumentResponseDto>> {
    const assetWhere: Prisma.AssetWhereInput = {
      AND: [this.scope.assetScopeWhere(actor)],
    };
    const assetAnd = assetWhere.AND as Prisma.AssetWhereInput[];
    if (filters.processId !== undefined) {
      assetAnd.push({ processId: filters.processId });
    }


    const where: Prisma.DocumentWhereInput = { AND: [{ asset: assetWhere }] };
    const and = where.AND as Prisma.DocumentWhereInput[];
    if (filters.assetId !== undefined) {
      and.push({ assetId: filters.assetId });
    }
    if (filters.status !== undefined) {
      and.push({ status: filters.status });
    }
    if (filters.requestId !== undefined) {
      // Documentos del proyecto: vinculados directamente o por el activo de origen.
      and.push({
        OR: [{ requestId: filters.requestId }, { asset: { requestId: filters.requestId } }],
      });
    }
    if (filters.categoryCode !== undefined) {
      and.push({ categoryCode: filters.categoryCode });
    }
    const q = normalizeSearch(filters.q);
    if (q !== undefined) {
      // El texto coincide con el título o, si parece un código (DOC-0012, doc-12, 12),
      // con el número del documento.
      const byNumber = /^(?:doc-?)?(\d{1,9})$/i.exec(q);
      and.push({
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          ...(byNumber ? [{ number: Number(byNumber[1]) }] : []),
        ],
      });
    }

    const window = resolveLegacyTakeWindow(filters);
    const sort = filters.sort ?? 'createdAt';
    const dir = filters.dir ?? (sort === 'createdAt' ? 'desc' : 'asc');
    const [rows, total] = await Promise.all([
      this.prisma.document.findMany({
        where,
        orderBy: [{ [sort]: dir }, { id: 'asc' }],
        include: DOCUMENT_INCLUDE,
        skip: window.skip,
        take: window.take,
      }),
      this.prisma.document.count({ where }),
    ]);
    return buildPageResult(
      await this.toResponses(actor, rows),
      total,
      window,
    );
  }

  async get(actor: CurrentActor, id: string): Promise<DocumentResponseDto> {
    const { document } = await this.requireDocumentInScope(actor, id);
    return (await this.toResponses(actor, [document]))[0];
  }

  async createDocument(
    actor: CurrentActor,
    dto: CreateDocumentDto,
  ): Promise<DocumentResponseDto> {
    const asset = await this.requireAssetInScope(actor, dto.assetId);
    // Crear documento no mueve el estado del activo: nextStatus = estado actual.
    this.scope.requireAssetWritable(actor, asset, asset.status);
    if (dto.requestId !== undefined) {
      await this.requireOpenProjectInScope(actor, dto.requestId);
    }
    await this.assertCategory(dto.categoryCode);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const document = await tx.document.create({
          data: {
            assetId: dto.assetId,
            title: dto.title,
            status: DocStatus.BORRADOR,
            ...(dto.categoryCode !== undefined ? { categoryCode: dto.categoryCode } : {}),
            ...(dto.requestId !== undefined ? { requestId: dto.requestId } : {}),
          },
        });

        const version = await tx.documentVersion.create({
          data: {
            documentId: document.id,
            versionNumber: 1,
            content: dto.content,
            authorUserId: actor.userId,
          },
        });

        const withPointer = await tx.document.update({
          where: { id: document.id },
          data: { currentVersionId: version.id },
          include: DOCUMENT_INCLUDE,
        });

        await this.audit.record(tx, {
          actorUserId: actor.userId,
          action: 'CREATE',
          objectType: 'DOCUMENT',
          objectId: document.id,
          scopeProcessId: asset.processId,
          before: null,
          after: this.documentSnapshot(withPointer),
        });
        await this.audit.record(tx, {
          actorUserId: actor.userId,
          action: 'CREATE',
          objectType: 'DOCUMENT_VERSION',
          objectId: version.id,
          scopeProcessId: asset.processId,
          before: null,
          after: this.versionSnapshot(version),
        });

        return withPointer;
      });

      return (await this.toResponses(actor, [created]))[0];
    } catch (error) {
      throw this.mapError(error);
    }
  }

  async updateDocument(
    actor: CurrentActor,
    id: string,
    dto: UpdateDocumentDto,
  ): Promise<DocumentResponseDto> {
    const { document, asset } = await this.requireDocumentInScope(actor, id);
    this.scope.requireAssetWritable(actor, asset, asset.status);
    await this.assertProjectOpen(document.requestId);
    await this.assertCategory(dto.categoryCode);

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.document.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.categoryCode !== undefined ? { categoryCode: dto.categoryCode } : {}),
        },
        include: DOCUMENT_INCLUDE,
      });

      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'DOCUMENT',
        objectId: row.id,
        scopeProcessId: asset.processId,
        before: this.documentSnapshot(document),
        after: this.documentSnapshot(row),
      });

      return row;
    });

    return (await this.toResponses(actor, [updated]))[0];
  }

  async createVersion(
    actor: CurrentActor,
    id: string,
    dto: CreateDocumentVersionDto,
  ): Promise<DocumentResponseDto> {
    const { document, asset } = await this.requireDocumentInScope(actor, id);
    // Versionar NO mueve el estado del documento (D6): nextStatus = asset.status.
    this.scope.requireAssetWritable(actor, asset, asset.status);
    await this.assertProjectOpen(document.requestId);

    // Un unico reintento server-side ante P2002 recomputando max+1 (finding #7).
    try {
      return await this.appendVersion(actor, document, asset, dto.content);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        try {
          return await this.appendVersion(actor, document, asset, dto.content);
        } catch (retryError) {
          if (this.isUniqueViolation(retryError)) {
            throw new ConflictException(
              'Otra edición creó una versión; recarga el historial.',
            );
          }
          throw retryError;
        }
      }
      throw error;
    }
  }

  /** Crea la siguiente version (max+1), mueve el puntero y audita. */
  private async appendVersion(
    actor: CurrentActor,
    document: DocumentWithCurrent,
    asset: AssetModel,
    content: string,
  ): Promise<DocumentResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const max = await tx.documentVersion.aggregate({
        where: { documentId: document.id },
        _max: { versionNumber: true },
      });
      const nextNumber = (max._max.versionNumber ?? 0) + 1;

      const version = await tx.documentVersion.create({
        data: {
          documentId: document.id,
          versionNumber: nextNumber,
          content,
          authorUserId: actor.userId,
        },
      });

      // Solo se mueve el puntero; Document.status NO se toca (D6). Excepcion: la
      // documentacion de cierre ya enviada o aprobada vuelve a BORRADOR, porque
      // el contenido aprobado debe ser exactamente el revisado.
      // D9: un VIGENTE versionado vuelve a BORRADOR en toda categoría (el
      // contenido vigente debe ser el aprobado). PENDIENTE_APROBACION conserva
      // su comportamiento: solo cierre vuelve a borrador.
      const resetsApproval =
        document.status === DocStatus.VIGENTE ||
        (document.categoryCode === CLOSURE_DOC_CATEGORY &&
          document.status === DocStatus.PENDIENTE_APROBACION);
      const withPointer = await tx.document.update({
        where: { id: document.id },
        data: {
          currentVersionId: version.id,
          ...(resetsApproval ? { status: DocStatus.BORRADOR } : {}),
        },
        include: DOCUMENT_INCLUDE,
      });

      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'CREATE',
        objectType: 'DOCUMENT_VERSION',
        objectId: version.id,
        scopeProcessId: asset.processId,
        before: null,
        after: this.versionSnapshot(version),
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'DOCUMENT',
        objectId: document.id,
        scopeProcessId: asset.processId,
        before: this.documentSnapshot(document),
        after: this.documentSnapshot(withPointer),
      });

      return (await this.toResponses(actor, [withPointer]))[0];
    });
  }

  async listVersions(
    actor: CurrentActor,
    id: string,
  ): Promise<DocumentVersionResponseDto[]> {
    const { document } = await this.requireDocumentInScope(actor, id);
    const rows = await this.prisma.documentVersion.findMany({
      where: { documentId: document.id },
      orderBy: { versionNumber: 'desc' },
    });
    return rows.map((row) => this.versionToResponse(row));
  }

  async getVersionContent(
    actor: CurrentActor,
    id: string,
    versionId: string,
  ): Promise<DocumentContentResponseDto> {
    const { document } = await this.requireDocumentInScope(actor, id);
    const version = await this.prisma.documentVersion.findFirst({
      where: { id: versionId, documentId: document.id },
    });
    if (!version) {
      throw new NotFoundException('No se encontró la versión.');
    }
    return {
      documentId: document.id,
      versionId: version.id,
      versionNumber: version.versionNumber,
      title: document.title,
      content: version.content,
    };
  }

  async getCurrentContent(
    actor: CurrentActor,
    id: string,
  ): Promise<DocumentContentResponseDto> {
    const { document } = await this.requireDocumentInScope(actor, id);
    if (!document.currentVersionId) {
      throw new NotFoundException('El documento no tiene contenido.');
    }
    const version = await this.prisma.documentVersion.findFirst({
      where: { id: document.currentVersionId, documentId: document.id },
    });
    if (!version) {
      throw new NotFoundException('El documento no tiene contenido.');
    }
    return {
      documentId: document.id,
      versionId: version.id,
      versionNumber: version.versionNumber,
      title: document.title,
      content: version.content,
    };
  }

  async changeStatus(
    actor: CurrentActor,
    id: string,
    dto: ChangeDocumentStatusDto,
  ): Promise<DocumentResponseDto> {
    const { document, asset } = await this.requireDocumentInScope(actor, id);
    const nextStatus = this.state.assertTransition(document.status, dto.targetStatus);
    // Cambiar estado del documento esta reservado a lider/jefe (design §2.3): el
    // integrante nunca puede, aunque el activo este en BORRADOR.
    this.scope.requireProcessManager(actor, asset);
    await this.assertProjectOpen(document.requestId);

    const fromPending = document.status === DocStatus.PENDIENTE_APROBACION;
    const isDecision =
      fromPending &&
      (nextStatus === DocStatus.VIGENTE || nextStatus === DocStatus.RECHAZADO);
    if (isDecision && !actor.isJefeArea) {
      throw new ForbiddenException(
        'Solo el jefe de área puede aprobar o rechazar documentación.',
      );
    }
    // D9: «Vigente» exige aprobación. El paso directo a VIGENTE (publicar un
    // borrador o reactivar un archivado) es solo del jefe; el líder envía a
    // aprobación. En cierre se mantiene su 409 más específico (abajo).
    if (
      nextStatus === DocStatus.VIGENTE &&
      !fromPending &&
      !actor.isJefeArea &&
      document.categoryCode !== CLOSURE_DOC_CATEGORY
    ) {
      throw new ForbiddenException(
        'Solo el jefe de área puede publicar directamente; envía el documento a aprobación.',
      );
    }
    if (nextStatus === DocStatus.RECHAZADO && !dto.reason?.trim()) {
      throw new BadRequestException('Indica el motivo del rechazo.');
    }
    if (
      document.categoryCode === CLOSURE_DOC_CATEGORY &&
      nextStatus === DocStatus.VIGENTE &&
      !fromPending
    ) {
      throw new ConflictException(
        'La documentación de cierre debe enviarse a aprobación; no se puede publicar directamente.',
      );
    }

    const data: Prisma.DocumentUncheckedUpdateInput = { status: nextStatus };
    if (nextStatus === DocStatus.PENDIENTE_APROBACION) {
      data.submittedAt = new Date();
      data.submittedByUserId = actor.userId;
      data.reviewedAt = null;
      data.reviewedByUserId = null;
      data.reviewReason = null;
    }
    if (isDecision) {
      data.reviewedAt = new Date();
      data.reviewedByUserId = actor.userId;
      data.reviewReason = dto.reason?.trim() || null;
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.document.update({
        where: { id },
        data,
        include: DOCUMENT_INCLUDE,
      });

      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'DOCUMENT',
        objectId: row.id,
        scopeProcessId: asset.processId,
        before: this.documentSnapshot(document),
        after: this.documentSnapshot(row),
      });

      return row;
    });

    await this.notifyStatusChange(actor, updated, asset, nextStatus, isDecision);
    return (await this.toResponses(actor, [updated]))[0];
  }

  /** Atajo: enviar a aprobación (BORRADOR/RECHAZADO -> PENDIENTE_APROBACION). */
  submitForApproval(actor: CurrentActor, id: string): Promise<DocumentResponseDto> {
    return this.changeStatus(actor, id, { targetStatus: DocStatus.PENDIENTE_APROBACION });
  }

  /** Aprobar (-> VIGENTE) o rechazar (-> RECHAZADO, motivo obligatorio). Solo jefe. */
  review(
    actor: CurrentActor,
    id: string,
    dto: ReviewDocumentDto,
  ): Promise<DocumentResponseDto> {
    return this.changeStatus(actor, id, {
      targetStatus: dto.decision === 'APROBAR' ? DocStatus.VIGENTE : DocStatus.RECHAZADO,
      ...(dto.reason !== undefined ? { reason: dto.reason } : {}),
    });
  }

  /** Cola de documentos pendientes de aprobación dentro del alcance (Aprobaciones). */
  async pendingApproval(actor: CurrentActor): Promise<DocumentResponseDto[]> {
    const rows = await this.prisma.document.findMany({
      where: {
        AND: [
          { status: DocStatus.PENDIENTE_APROBACION },
          { asset: this.scope.assetScopeWhere(actor) },
        ],
      },
      orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }],
      include: DOCUMENT_INCLUDE,
    });
    return this.toResponses(actor, rows);
  }

  /** Ruta interna del documento en el portal. */
  private documentLink(doc: { id: string; assetId: string }): string {
    return `/activos/documentos?documentId=${encodeURIComponent(doc.id)}`;
  }

  private async notifyStatusChange(
    actor: CurrentActor,
    doc: DocumentModel,
    asset: AssetModel,
    nextStatus: DocStatus,
    isDecision: boolean,
  ): Promise<void> {
    const link = this.documentLink(doc);
    if (nextStatus === DocStatus.PENDIENTE_APROBACION) {
      await this.notifications.notify({
        userIds: await this.notifications.areaHeadsForProcess(asset.processId),
        excludeUserId: actor.userId,
        type: NotificationType.DOCUMENT_PENDING_APPROVAL,
        title: 'Documentación pendiente de aprobación',
        message: `«${doc.title}» espera tu aprobación.`,
        link,
        requestId: doc.requestId,
      });
    } else if (isDecision) {
      const approved = nextStatus === DocStatus.VIGENTE;
      await this.notifications.notify({
        userIds: [doc.submittedByUserId],
        excludeUserId: actor.userId,
        type: approved
          ? NotificationType.DOCUMENT_APPROVED
          : NotificationType.DOCUMENT_REJECTED,
        title: approved ? 'Documentación aprobada' : 'Documentación rechazada',
        message: approved
          ? `«${doc.title}» fue aprobada.`
          : `«${doc.title}» fue rechazada: ${doc.reviewReason ?? ''}`.trim(),
        link,
        requestId: doc.requestId,
      });
    }
  }

  /**
   * El proyecto (solicitud) al que se vincula un documento debe existir, estar
   * en el alcance del actor y no estar cerrado.
   */
  private async requireOpenProjectInScope(
    actor: CurrentActor,
    requestId: string,
  ): Promise<void> {
    const request = await this.prisma.request.findFirst({
      where: {
        id: requestId,
        deletedAt: null,
        ...(actor.isJefeArea
          ? {}
          : { mainProcessId: { in: Array.from(actor.scopedProcessIds) } }),
      },
      select: { operationalState: true },
    });
    if (!request) {
      throw new NotFoundException('No se encontró la solicitud.');
    }
    if (request.operationalState === 'CERRADA') {
      throw new ConflictException(
        'El proyecto está cerrado; no admite cambios en su documentación.',
      );
    }
  }

  /** Bloquea cambios ordinarios en documentos de un proyecto cerrado (CIE-01). */
  private async assertProjectOpen(requestId: string | null): Promise<void> {
    if (!requestId) return;
    const request = await this.prisma.request.findFirst({
      where: { id: requestId },
      select: { operationalState: true },
    });
    if (request?.operationalState === 'CERRADA') {
      throw new ConflictException(
        'El proyecto está cerrado; no admite cambios en su documentación.',
      );
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }

  /** Traduce P2002 -> 409; el resto se propaga tal cual. */
  private mapError(error: unknown): unknown {
    if (this.isUniqueViolation(error)) {
      return new ConflictException('El documento entra en conflicto con otro registro.');
    }
    return error;
  }
}
