import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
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
import {
  sanitizeFileName,
  validateEvidenceFile,
  type UploadedEvidenceFile,
} from '../../storage/evidence-file';
import { StorageService } from '../../storage/storage.service';
import { extensionAllowed } from '../../closure/closure-params';
import { ClosureRequirementsService } from '../../closure/closure-requirements.service';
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
import { UploadDocumentDto } from './dto/upload-document.dto';
import { ChangeDocumentStatusDto } from './dto/change-document-status.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import {
  DocumentFileDownloadDto,
  DocumentVersionResponseDto,
} from './dto/document-version-response.dto';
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
    select: {
      id: true,
      versionNumber: true,
      authorUserId: true,
      createdAt: true,
      kind: true,
      fileName: true,
      sizeBytes: true,
      linkUrl: true,
    },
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
    | Pick<
        DocumentVersionModel,
        | 'id'
        | 'versionNumber'
        | 'authorUserId'
        | 'createdAt'
        | 'kind'
        | 'fileName'
        | 'sizeBytes'
        | 'linkUrl'
      >
    | null;
  /** Nombre del activo y su número (de ahí sale assetCode). */
  asset: { name: string; number: number };
  request: { code: string; title: string; deletedAt: Date | null } | null;
};

/** Contenido de una versión: Markdown, archivo ya validado o enlace. */
type VersionInput =
  | { kind: 'TEXTO'; content: string }
  | { kind: 'ENLACE'; linkUrl: string }
  | { kind: 'ARCHIVO'; file: UploadedEvidenceFile };

interface StoredFile {
  key: string;
}

const ACTIVE_REQUIREMENT_DOCUMENT_MESSAGE =
  'Ya hay un documento activo para ese requisito en el proyecto. Carga una versión nueva en él o archívalo antes de crear otro.';

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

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
    private readonly storage: StorageService,
    private readonly requirements: ClosureRequirementsService,
  ) {}

  private documentSnapshot(row: DocumentModel): Prisma.InputJsonValue {
    return {
      id: row.id,
      assetId: row.assetId,
      title: row.title,
      categoryCode: row.categoryCode,
      status: row.status,
      currentVersionId: row.currentVersionId,
      requirementId: row.requirementId,
    };
  }

  private versionSnapshot(
    row: Pick<
      DocumentVersionModel,
      'id' | 'documentId' | 'versionNumber' | 'authorUserId' | 'content' | 'kind' | 'fileName'
    >,
  ): Prisma.InputJsonValue {
    // El contenido NO se guarda en auditoria (se referencia por id): solo el
    // numero de version y la longitud (design §5).
    return {
      id: row.id,
      documentId: row.documentId,
      versionNumber: row.versionNumber,
      authorUserId: row.authorUserId,
      kind: row.kind,
      fileName: row.fileName,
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
      requirementId: row.requirementId,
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
            kind: row.currentVersion.kind,
            fileName: row.currentVersion.fileName,
            sizeBytes: row.currentVersion.sizeBytes,
            linkUrl: row.currentVersion.linkUrl,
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
      kind: row.kind,
      fileName: row.fileName,
      contentType: row.contentType,
      sizeBytes: row.sizeBytes,
      linkUrl: row.linkUrl,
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

  /**
   * Valida y normaliza el contenido de una versión que NO es un archivo: TEXTO
   * (Markdown, por defecto) o ENLACE (URL http o https).
   */
  private versionInputFromDto(dto: {
    kind?: 'TEXTO' | 'ENLACE';
    content?: string;
    linkUrl?: string;
  }): VersionInput {
    const kind = dto.kind ?? 'TEXTO';
    if (kind === 'ENLACE') {
      const url = dto.linkUrl?.trim();
      if (!url || !isHttpUrl(url)) {
        throw new BadRequestException(
          'Indica un enlace válido que empiece por http:// o https://.',
        );
      }
      return { kind: 'ENLACE', linkUrl: url };
    }
    if (!dto.content || dto.content.length === 0) {
      throw new BadRequestException('El contenido es obligatorio.');
    }
    return { kind: 'TEXTO', content: dto.content };
  }

  /** Valida el archivo contra los parámetros de la maestra CIERRE_PARAM. */
  private async assertUploadedFile(
    file: UploadedEvidenceFile | undefined,
  ): Promise<UploadedEvidenceFile> {
    const params = await this.requirements.fileParams();
    const problem = validateEvidenceFile(file, params.maxMb * 1024 * 1024);
    if (problem) throw new BadRequestException(problem);
    const upload = file as UploadedEvidenceFile;
    if (!extensionAllowed(upload.originalname, params.allowedExtensions)) {
      throw new BadRequestException(
        `Tipo de archivo no permitido. Extensiones válidas: ${params.allowedExtensions.join(', ')}.`,
      );
    }
    return upload;
  }

  /**
   * Un documento ligado a un requisito de cierre (BL-099): exige proyecto,
   * que el requisito aplique al proyecto (base, proceso principal o
   * participantes, con exclusiones), que no sea de tipo TEXTO y que no haya ya
   * otro documento activo para ese requisito.
   */
  private async assertRequirementLink(
    requestId: string | undefined,
    requirementId: string,
    kind: VersionInput['kind'],
    exceptDocumentId?: string,
  ): Promise<void> {
    if (!requestId) {
      throw new BadRequestException(
        'Un documento requerido para el cierre debe pertenecer a un proyecto.',
      );
    }
    if (kind === 'TEXTO') {
      throw new BadRequestException(
        'Los documentos requeridos para el cierre se cargan como archivo o enlace.',
      );
    }
    const request = await this.prisma.request.findFirst({
      where: { id: requestId },
      select: { mainProcessId: true },
    });
    const applicable = await this.requirements.applicableFor(
      requestId,
      request?.mainProcessId ?? null,
    );
    if (!applicable.some((r) => r.id === requirementId)) {
      throw new BadRequestException('Ese documento no es requerido para este proyecto.');
    }
    const active = await this.prisma.document.findFirst({
      where: {
        requestId,
        requirementId,
        status: { notIn: [DocStatus.RECHAZADO, DocStatus.ARCHIVADA] },
        ...(exceptDocumentId ? { id: { not: exceptDocumentId } } : {}),
      },
      select: { id: true },
    });
    if (active) {
      throw new ConflictException(ACTIVE_REQUIREMENT_DOCUMENT_MESSAGE);
    }
  }

  async createDocument(
    actor: CurrentActor,
    dto: CreateDocumentDto,
  ): Promise<DocumentResponseDto> {
    const input = this.versionInputFromDto(dto);
    return this.createWithFirstVersion(actor, dto, input);
  }

  /** Crea un documento de un proyecto cuya versión 1 es un archivo (multipart). */
  async uploadDocument(
    actor: CurrentActor,
    dto: Omit<UploadDocumentDto, 'file'>,
    file: UploadedEvidenceFile | undefined,
  ): Promise<DocumentResponseDto> {
    const upload = await this.assertUploadedFile(file);
    return this.createWithFirstVersion(
      actor,
      {
        assetId: dto.assetId,
        title: dto.title,
        requestId: dto.requestId,
        ...(dto.requirementId !== undefined ? { requirementId: dto.requirementId } : {}),
        ...(dto.categoryCode !== undefined ? { categoryCode: dto.categoryCode } : {}),
      },
      { kind: 'ARCHIVO', file: upload },
    );
  }

  private async createWithFirstVersion(
    actor: CurrentActor,
    dto: {
      assetId: string;
      title: string;
      categoryCode?: string;
      requestId?: string;
      requirementId?: string;
    },
    input: VersionInput,
  ): Promise<DocumentResponseDto> {
    const asset = await this.requireAssetInScope(actor, dto.assetId);
    // Crear documento no mueve el estado del activo: nextStatus = estado actual.
    this.scope.requireAssetWritable(actor, asset, asset.status);
    if (dto.requestId !== undefined) {
      await this.requireOpenProjectInScope(actor, dto.requestId);
    }
    if (input.kind === 'ARCHIVO' && dto.requestId === undefined) {
      throw new BadRequestException('Los archivos se cargan en documentos de un proyecto.');
    }
    // Un documento de requisito es siempre de la categoría de cierre.
    const categoryCode =
      dto.requirementId !== undefined ? CLOSURE_DOC_CATEGORY : dto.categoryCode;
    if (dto.requirementId !== undefined) {
      await this.assertRequirementLink(dto.requestId, dto.requirementId, input.kind);
    }
    await this.assertCategory(categoryCode);

    const documentId = randomUUID();
    const stored = await this.storeVersionFile(input, dto.requestId, documentId, 1);
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const document = await tx.document.create({
          data: {
            id: documentId,
            assetId: dto.assetId,
            title: dto.title,
            status: DocStatus.BORRADOR,
            ...(categoryCode !== undefined ? { categoryCode } : {}),
            ...(dto.requestId !== undefined ? { requestId: dto.requestId } : {}),
            ...(dto.requirementId !== undefined ? { requirementId: dto.requirementId } : {}),
          },
        });

        const version = await tx.documentVersion.create({
          data: {
            documentId: document.id,
            versionNumber: 1,
            authorUserId: actor.userId,
            ...this.versionData(input, stored),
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
      if (stored) await this.storage.remove(stored.key).catch(() => undefined);
      throw this.mapError(error);
    }
  }

  /** Guarda el archivo de una versión ARCHIVO en el almacenamiento privado. */
  private async storeVersionFile(
    input: VersionInput,
    requestId: string | null | undefined,
    documentId: string,
    versionNumber: number,
  ): Promise<StoredFile | null> {
    if (input.kind !== 'ARCHIVO') return null;
    if (!requestId) {
      throw new BadRequestException('Los archivos se cargan en documentos de un proyecto.');
    }
    const key = `proyectos/${requestId}/cierre/${documentId}/v${versionNumber}/${randomUUID()}-${sanitizeFileName(input.file.originalname)}`;
    await this.storage.put(key, input.file.buffer, input.file.mimetype);
    return { key };
  }

  /** Columnas de DocumentVersion según el tipo de versión. */
  private versionData(
    input: VersionInput,
    stored: StoredFile | null,
  ): Pick<
    Prisma.DocumentVersionUncheckedCreateInput,
    'kind' | 'content' | 'fileKey' | 'fileName' | 'contentType' | 'sizeBytes' | 'linkUrl'
  > {
    if (input.kind === 'ARCHIVO' && stored) {
      return {
        kind: 'ARCHIVO',
        content: '',
        fileKey: stored.key,
        fileName: input.file.originalname.slice(-200),
        contentType: input.file.mimetype,
        sizeBytes: input.file.size,
      };
    }
    if (input.kind === 'ENLACE') {
      return { kind: 'ENLACE', content: '', linkUrl: input.linkUrl };
    }
    return { kind: 'TEXTO', content: input.kind === 'TEXTO' ? input.content : '' };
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
    const input = this.versionInputFromDto(dto);
    return this.addVersion(actor, id, input);
  }

  /** Nueva versión de un documento de proyecto como archivo (multipart). */
  async uploadVersion(
    actor: CurrentActor,
    id: string,
    file: UploadedEvidenceFile | undefined,
  ): Promise<DocumentResponseDto> {
    const upload = await this.assertUploadedFile(file);
    return this.addVersion(actor, id, { kind: 'ARCHIVO', file: upload });
  }

  private async addVersion(
    actor: CurrentActor,
    id: string,
    input: VersionInput,
  ): Promise<DocumentResponseDto> {
    const { document, asset } = await this.requireDocumentInScope(actor, id);
    // Versionar NO mueve el estado del documento (D6): nextStatus = asset.status.
    this.scope.requireAssetWritable(actor, asset, asset.status);
    await this.assertProjectOpen(document.requestId);
    if (document.requirementId && input.kind === 'TEXTO') {
      throw new BadRequestException(
        'Los documentos requeridos para el cierre se cargan como archivo o enlace.',
      );
    }
    if (input.kind === 'ARCHIVO' && document.requestId === null) {
      throw new BadRequestException('Los archivos se cargan en documentos de un proyecto.');
    }

    // Un unico reintento server-side ante P2002 recomputando max+1 (finding #7).
    try {
      return await this.appendVersion(actor, document, asset, input);
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        try {
          return await this.appendVersion(actor, document, asset, input);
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
    input: VersionInput,
  ): Promise<DocumentResponseDto> {
    // Solo un archivo necesita conocer el número antes de la transacción (clave del objeto).
    const before =
      input.kind === 'ARCHIVO'
        ? await this.prisma.documentVersion.aggregate({
            where: { documentId: document.id },
            _max: { versionNumber: true },
          })
        : null;
    const stored = await this.storeVersionFile(
      input,
      document.requestId,
      document.id,
      (before?._max.versionNumber ?? 0) + 1,
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const max = await tx.documentVersion.aggregate({
          where: { documentId: document.id },
          _max: { versionNumber: true },
        });
        const nextNumber = (max._max.versionNumber ?? 0) + 1;

        const version = await tx.documentVersion.create({
          data: {
            documentId: document.id,
            versionNumber: nextNumber,
            authorUserId: actor.userId,
            ...this.versionData(input, stored),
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
    } catch (error) {
      // No dejar huérfano el objeto si falló el registro en la base.
      if (stored) await this.storage.remove(stored.key).catch(() => undefined);
      throw error;
    }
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
    this.assertTextVersion(version);
    return {
      documentId: document.id,
      versionId: version.id,
      versionNumber: version.versionNumber,
      title: document.title,
      content: version.content,
    };
  }

  private assertTextVersion(version: Pick<DocumentVersionModel, 'kind'>): void {
    if (version.kind !== 'TEXTO') {
      throw new BadRequestException(
        'Esta versión no es de texto: descarga el archivo o abre el enlace.',
      );
    }
  }

  /** URL prefirmada de corta vida para descargar el archivo de una versión (alcance de lectura). */
  async downloadVersion(
    actor: CurrentActor,
    id: string,
    versionId: string,
  ): Promise<DocumentFileDownloadDto> {
    const { document } = await this.requireDocumentInScope(actor, id);
    const version = await this.prisma.documentVersion.findFirst({
      where: { id: versionId, documentId: document.id },
    });
    if (!version) {
      throw new NotFoundException('No se encontró la versión.');
    }
    if (version.kind !== 'ARCHIVO' || !version.fileKey || !version.fileName) {
      throw new BadRequestException('Esta versión no es un archivo descargable.');
    }
    const presigned = await this.storage.presignDownload(
      version.fileKey,
      version.fileName,
      version.contentType ?? 'application/octet-stream',
    );
    return { ...presigned, fileName: version.fileName };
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
    this.assertTextVersion(version);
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

    let updated: DocumentWithCurrent;
    try {
      updated = await this.prisma.$transaction(async (tx) => {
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
    } catch (error) {
      // Reenviar un rechazado cuando ya hay otro documento activo del requisito.
      if (this.isUniqueViolation(error) && Boolean(document.requirementId)) {
        throw new ConflictException(ACTIVE_REQUIREMENT_DOCUMENT_MESSAGE);
      }
      throw error;
    }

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
      return new ConflictException(
        'El documento entra en conflicto con otro registro (si es un documento requerido, ya hay uno activo para ese requisito).',
      );
    }
    return error;
  }
}
