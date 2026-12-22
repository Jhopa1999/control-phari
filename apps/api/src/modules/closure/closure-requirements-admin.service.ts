import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import { CurrentActor } from '../auth/current-actor';
import {
  sanitizeFileName,
  validateEvidenceFile,
  type UploadedEvidenceFile,
} from '../storage/evidence-file';
import { StorageService } from '../storage/storage.service';
import { extensionAllowed } from './closure-params';
import { ClosureRequirementsService } from './closure-requirements.service';
import { requirementNameKey } from './closure-requirements';
import {
  ClosureFileDownloadDto,
  ClosureRequirementDto,
  CreateClosureRequirementDto,
  ListClosureRequirementsDto,
  SetClosureRequirementExclusionsDto,
  UpdateClosureRequirementDto,
} from './dto/closure-requirement.dto';

const INCLUDE = {
  process: { select: { code: true, name: true } },
  exclusions: { select: { processId: true } },
} as const;

type RequirementRow = Prisma.ClosureDocumentRequirementGetPayload<{ include: typeof INCLUDE }>;

/** Máximo de un archivo guía (MB); la plantilla es de ayuda, no un entregable. */
const GUIDE_MAX_MB = 10;

/**
 * Configuración de los documentos requeridos para el cierre (BL-099). Lectura
 * para los tres roles de área; toda escritura es EXCLUSIVA del jefe de área
 * (ADMIN, líder e integrante reciben 403). Nunca se borra un requisito: se
 * desactiva. Cada cambio queda en auditoría (CLOSURE_REQUIREMENT).
 */
@Injectable()
export class ClosureRequirementsAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
    private readonly requirements: ClosureRequirementsService,
  ) {}

  private requireJefe(actor: CurrentActor): void {
    if (!actor.isJefeArea) {
      throw new ForbiddenException(
        'Solo el jefe de área puede definir los documentos requeridos para el cierre.',
      );
    }
  }

  private toDto(row: RequirementRow): ClosureRequirementDto {
    return {
      id: row.id,
      scope: row.scope,
      processId: row.processId,
      processCode: row.process?.code ?? null,
      processName: row.process?.name ?? null,
      name: row.name,
      instructions: row.instructions,
      hasGuide: row.guideFileKey !== null,
      guideFileName: row.guideFileName,
      guideSizeBytes: row.guideSizeBytes,
      sortOrder: row.sortOrder,
      active: row.active,
      excludedProcessIds: row.exclusions.map((e) => e.processId),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private snapshot(row: RequirementRow): Prisma.InputJsonValue {
    return {
      id: row.id,
      scope: row.scope,
      processId: row.processId,
      name: row.name,
      instructions: row.instructions,
      guideFileName: row.guideFileName,
      sortOrder: row.sortOrder,
      active: row.active,
      excludedProcessIds: row.exclusions.map((e) => e.processId).sort(),
    };
  }

  private async require(id: string): Promise<RequirementRow> {
    const row = await this.prisma.closureDocumentRequirement.findFirst({
      where: { id },
      include: INCLUDE,
    });
    if (!row) {
      throw new NotFoundException('No se encontró el documento requerido.');
    }
    return row;
  }

  private async assertActiveProcess(processId: string): Promise<void> {
    const process = await this.prisma.process.findFirst({
      where: { id: processId },
      select: { active: true },
    });
    if (!process) throw new BadRequestException('El proceso seleccionado no existe.');
    if (!process.active) throw new BadRequestException('El proceso seleccionado está inactivo.');
  }

  private async assertUniqueName(
    scope: string,
    processId: string | null,
    nameKey: string,
    exceptId?: string,
  ): Promise<void> {
    const dup = await this.prisma.closureDocumentRequirement.findFirst({
      where: {
        scope,
        processId,
        nameKey,
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { id: true },
    });
    if (dup) {
      throw new ConflictException(
        scope === 'BASE'
          ? 'Ya existe un documento base con ese nombre.'
          : 'Ya existe un documento con ese nombre para ese proceso.',
      );
    }
  }

  private isUnique(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }

  async list(filters: ListClosureRequirementsDto): Promise<ClosureRequirementDto[]> {
    const rows = await this.prisma.closureDocumentRequirement.findMany({
      where: {
        ...(filters.scope !== undefined ? { scope: filters.scope } : {}),
        ...(filters.processId !== undefined ? { processId: filters.processId } : {}),
        ...(filters.active !== undefined ? { active: filters.active } : {}),
      },
      include: INCLUDE,
      orderBy: [{ scope: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map((r) => this.toDto(r));
  }

  async create(
    actor: CurrentActor,
    dto: CreateClosureRequirementDto,
  ): Promise<ClosureRequirementDto> {
    this.requireJefe(actor);
    const name = dto.name.trim();
    const nameKey = requirementNameKey(name);
    if (!nameKey) throw new BadRequestException('El nombre del documento es obligatorio.');
    let processId: string | null = null;
    if (dto.scope === 'PROCESO') {
      if (!dto.processId) {
        throw new BadRequestException('Indica el proceso al que pertenece el documento.');
      }
      await this.assertActiveProcess(dto.processId);
      processId = dto.processId;
    } else if (dto.processId) {
      throw new BadRequestException('Un documento base no pertenece a un proceso.');
    }
    await this.assertUniqueName(dto.scope, processId, nameKey);
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.closureDocumentRequirement.create({
          data: {
            scope: dto.scope,
            processId,
            name,
            nameKey,
            instructions: dto.instructions?.trim() ? dto.instructions.trim() : null,
            sortOrder: dto.sortOrder ?? 0,
          },
          include: INCLUDE,
        });
        await this.audit.record(tx, {
          actorUserId: actor.userId,
          action: 'CREATE',
          objectType: 'CLOSURE_REQUIREMENT',
          objectId: row.id,
          scopeProcessId: processId,
          before: null,
          after: this.snapshot(row),
        });
        return row;
      });
      return this.toDto(created);
    } catch (error) {
      if (this.isUnique(error)) {
        throw new ConflictException('Ya existe un documento con ese nombre.');
      }
      throw error;
    }
  }

  async update(
    actor: CurrentActor,
    id: string,
    dto: UpdateClosureRequirementDto,
  ): Promise<ClosureRequirementDto> {
    this.requireJefe(actor);
    const existing = await this.require(id);
    const data: Prisma.ClosureDocumentRequirementUncheckedUpdateInput = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      const nameKey = requirementNameKey(name);
      if (!nameKey) throw new BadRequestException('El nombre del documento es obligatorio.');
      if (nameKey !== existing.nameKey) {
        await this.assertUniqueName(existing.scope, existing.processId, nameKey, id);
      }
      data.name = name;
      data.nameKey = nameKey;
    }
    if (dto.instructions !== undefined) {
      data.instructions = dto.instructions.trim() ? dto.instructions.trim() : null;
    }
    if (dto.sortOrder !== undefined) data.sortOrder = dto.sortOrder;
    if (dto.active !== undefined) data.active = dto.active;
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const row = await tx.closureDocumentRequirement.update({
          where: { id },
          data,
          include: INCLUDE,
        });
        await this.audit.record(tx, {
          actorUserId: actor.userId,
          action: 'UPDATE',
          objectType: 'CLOSURE_REQUIREMENT',
          objectId: id,
          scopeProcessId: existing.processId,
          before: this.snapshot(existing),
          after: this.snapshot(row),
        });
        return row;
      });
      return this.toDto(updated);
    } catch (error) {
      if (this.isUnique(error)) {
        throw new ConflictException('Ya existe un documento con ese nombre.');
      }
      throw error;
    }
  }

  /** Reemplaza los procesos donde un requisito BASE no se exige. */
  async setExclusions(
    actor: CurrentActor,
    id: string,
    dto: SetClosureRequirementExclusionsDto,
  ): Promise<ClosureRequirementDto> {
    this.requireJefe(actor);
    const existing = await this.require(id);
    if (existing.scope !== 'BASE') {
      throw new BadRequestException('Solo un documento base admite exclusiones por proceso.');
    }
    const processIds = [...new Set(dto.processIds)];
    if (processIds.length > 0) {
      const found = await this.prisma.process.count({ where: { id: { in: processIds } } });
      if (found !== processIds.length) {
        throw new BadRequestException('Algún proceso seleccionado no existe.');
      }
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.closureRequirementExclusion.deleteMany({
        where: { requirementId: id, processId: { notIn: processIds } },
      });
      await tx.closureRequirementExclusion.createMany({
        data: processIds.map((processId) => ({ requirementId: id, processId })),
        skipDuplicates: true,
      });
      const row = await tx.closureDocumentRequirement.findFirstOrThrow({
        where: { id },
        include: INCLUDE,
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CLOSURE_REQUIREMENT',
        objectId: id,
        scopeProcessId: null,
        before: this.snapshot(existing),
        after: this.snapshot(row),
      });
      return row;
    });
    return this.toDto(updated);
  }

  async uploadGuide(
    actor: CurrentActor,
    id: string,
    file: UploadedEvidenceFile | undefined,
  ): Promise<ClosureRequirementDto> {
    this.requireJefe(actor);
    const existing = await this.require(id);
    const params = await this.requirements.fileParams();
    const maxMb = Math.min(params.maxMb, GUIDE_MAX_MB);
    const problem = validateEvidenceFile(file, maxMb * 1024 * 1024);
    if (problem) throw new BadRequestException(problem);
    const upload = file as UploadedEvidenceFile;
    if (!extensionAllowed(upload.originalname, params.allowedExtensions)) {
      throw new BadRequestException(
        `Tipo de archivo no permitido. Extensiones válidas: ${params.allowedExtensions.join(', ')}.`,
      );
    }
    const key = `cierre/requisitos/${id}/guia-${randomUUID()}-${sanitizeFileName(upload.originalname)}`;
    await this.storage.put(key, upload.buffer, upload.mimetype);
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const row = await tx.closureDocumentRequirement.update({
          where: { id },
          data: {
            guideFileKey: key,
            guideFileName: upload.originalname.slice(-200),
            guideContentType: upload.mimetype,
            guideSizeBytes: upload.size,
          },
          include: INCLUDE,
        });
        await this.audit.record(tx, {
          actorUserId: actor.userId,
          action: 'UPDATE',
          objectType: 'CLOSURE_REQUIREMENT',
          objectId: id,
          scopeProcessId: existing.processId,
          before: this.snapshot(existing),
          after: this.snapshot(row),
        });
        return row;
      });
      if (existing.guideFileKey) {
        await this.storage.remove(existing.guideFileKey).catch(() => undefined);
      }
      return this.toDto(updated);
    } catch (error) {
      await this.storage.remove(key).catch(() => undefined);
      throw error;
    }
  }

  async removeGuide(actor: CurrentActor, id: string): Promise<ClosureRequirementDto> {
    this.requireJefe(actor);
    const existing = await this.require(id);
    if (!existing.guideFileKey) return this.toDto(existing);
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.closureDocumentRequirement.update({
        where: { id },
        data: {
          guideFileKey: null,
          guideFileName: null,
          guideContentType: null,
          guideSizeBytes: null,
        },
        include: INCLUDE,
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CLOSURE_REQUIREMENT',
        objectId: id,
        scopeProcessId: existing.processId,
        before: this.snapshot(existing),
        after: this.snapshot(row),
      });
      return row;
    });
    await this.storage.remove(existing.guideFileKey).catch(() => undefined);
    return this.toDto(updated);
  }

  async downloadGuide(id: string): Promise<ClosureFileDownloadDto> {
    const row = await this.require(id);
    if (!row.guideFileKey || !row.guideFileName) {
      throw new NotFoundException('Este documento no tiene archivo guía.');
    }
    return this.storage.presignDownload(
      row.guideFileKey,
      row.guideFileName,
      row.guideContentType ?? 'application/octet-stream',
    );
  }
}
