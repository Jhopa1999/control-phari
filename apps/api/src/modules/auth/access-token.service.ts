import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { AuditService } from '../audit/audit.service';
import {
  ACCESS_TOKEN_DURATIONS,
  ACCESS_TOKEN_MAX_ACTIVE,
  ACCESS_TOKEN_MAX_DAYS_DEFAULT,
  ACCESS_TOKEN_MAX_DAYS_PARAM,
  AccessTokenStatus,
  LAST_USED_REFRESH_MS,
  computeAccessTokenStatus,
  computeExpiresAt,
  generateAccessToken,
  isAccessTokenValue,
  parseMaxDays,
} from './access-token.util';
import { hashToken } from './auth-token.util';
import { AUTH_PARAM_CATALOG } from './auth-throttle.service';
import { CurrentActor } from './current-actor';
import {
  AccessTokenResponseDto,
  AdminAccessTokenResponseDto,
  CreateAccessTokenDto,
  CreatedAccessTokenResponseDto,
  ListAccessTokensDto,
  PaginatedAccessTokensResponseDto,
} from './dto/access-token.dto';
import { loadActorByIdentifier } from './load-actor';

/** El tope se lee de la BD como máximo cada 30 s (igual que PasswordPolicyService). */
const SETTINGS_TTL_MS = 30_000;
const DEFAULT_PAGE_SIZE = 25;

type TokenRow = {
  id: string;
  name: string;
  expiresAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
};

/**
 * Tokens de acceso personales: Bearer de larga duración que cada persona crea
 * desde su perfil. En la BD solo vive el hash sha256; el valor en claro se
 * devuelve una única vez, al crearlo.
 */
@Injectable()
export class AccessTokenService {
  private cachedMaxDays: { at: number; value: number } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Tope vigente de duración, en días (30..365; 365 si falta el parámetro). */
  async getMaxDays(): Promise<number> {
    const now = Date.now();
    if (this.cachedMaxDays && now - this.cachedMaxDays.at < SETTINGS_TTL_MS) {
      return this.cachedMaxDays.value;
    }
    let label: string | undefined;
    try {
      const param = await this.prisma.catalogItem.findFirst({
        where: { catalog: AUTH_PARAM_CATALOG, code: ACCESS_TOKEN_MAX_DAYS_PARAM, active: true },
        select: { label: true },
      });
      label = param?.label;
    } catch {
      // Sin acceso a las maestras se aplica el valor por defecto (seguro).
    }
    const value = label === undefined ? ACCESS_TOKEN_MAX_DAYS_DEFAULT : parseMaxDays(label);
    this.cachedMaxDays = { at: now, value };
    return value;
  }

  async getSettings(): Promise<{ maxDays: number }> {
    return { maxDays: await this.getMaxDays() };
  }

  /** Cambia el tope. No toca los tokens ya creados. Se audita como CATALOG_ITEM UPDATE. */
  async updateMaxDays(actor: CurrentActor, maxDays: number): Promise<{ maxDays: number }> {
    await this.prisma.$transaction(async (tx) => {
      const where = { catalog: AUTH_PARAM_CATALOG, code: ACCESS_TOKEN_MAX_DAYS_PARAM };
      const current = await tx.catalogItem.findFirst({ where });
      let itemId: string;
      let before: string | null = null;
      if (current) {
        before = current.label;
        await tx.catalogItem.update({ where: { id: current.id }, data: { label: String(maxDays), active: true } });
        itemId = current.id;
      } else {
        const created = await tx.catalogItem.create({
          data: {
            ...where,
            label: String(maxDays),
            description: 'Duración máxima, en días, de un token de acceso personal (entre 30 y 365). Bajarla no afecta a los tokens ya creados.',
          },
        });
        itemId = created.id;
      }
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'UPDATE',
        objectType: 'CATALOG_ITEM',
        objectId: itemId,
        scopeProcessId: null,
        before: before === null ? null : { code: ACCESS_TOKEN_MAX_DAYS_PARAM, label: before },
        after: { code: ACCESS_TOKEN_MAX_DAYS_PARAM, label: String(maxDays) },
      });
    });
    this.cachedMaxDays = null;
    return { maxDays };
  }

  /** Crea un token para la persona. El valor en claro solo sale en esta respuesta. */
  async create(actor: CurrentActor, dto: CreateAccessTokenDto): Promise<CreatedAccessTokenResponseDto> {
    const name = (dto.name ?? '').trim();
    if (name.length === 0 || name.length > 80) {
      throw new BadRequestException('El nombre del token es obligatorio y admite hasta 80 caracteres.');
    }
    if (!(ACCESS_TOKEN_DURATIONS as readonly number[]).includes(dto.durationDays)) {
      throw new BadRequestException(
        `La duración debe ser una de estas: ${ACCESS_TOKEN_DURATIONS.join(', ')} días.`,
      );
    }
    const maxDays = await this.getMaxDays();
    if (dto.durationDays > maxDays) {
      throw new BadRequestException(`La duración máxima permitida es de ${maxDays} días.`);
    }
    const now = new Date();
    const active = await this.prisma.accessToken.count({
      where: { userId: actor.userId, revokedAt: null, expiresAt: { gt: now } },
    });
    if (active >= ACCESS_TOKEN_MAX_ACTIVE) {
      throw new ConflictException(
        `Ya tienes ${ACCESS_TOKEN_MAX_ACTIVE} tokens activos. Revoca alguno para crear otro.`,
      );
    }
    const token = generateAccessToken();
    const expiresAt = computeExpiresAt(now, dto.durationDays);
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.accessToken.create({
        data: { userId: actor.userId, name, tokenHash: hashToken(token), expiresAt },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'CREATE',
        objectType: 'ACCESS_TOKEN',
        objectId: created.id,
        scopeProcessId: null,
        before: null,
        after: { name, expiresAt: expiresAt.toISOString() },
      });
      return created;
    });
    return { ...this.toResponse(row, now), token };
  }

  /** Tokens de la persona: activos primero, luego del más reciente al más antiguo. */
  async listMine(actor: CurrentActor): Promise<AccessTokenResponseDto[]> {
    const now = new Date();
    const rows = await this.prisma.accessToken.findMany({
      where: { userId: actor.userId },
      orderBy: { createdAt: 'desc' },
    });
    const items = rows.map((row) => this.toResponse(row, now));
    const isLive = (s: AccessTokenStatus) => s === 'ACTIVE' || s === 'EXPIRING';
    return [...items.filter((i) => isLive(i.status)), ...items.filter((i) => !isLive(i.status))];
  }

  /** Todos los tokens, con filtros y paginación (administración). */
  async listAll(filters: ListAccessTokensDto): Promise<PaginatedAccessTokensResponseDto> {
    const now = new Date();
    const where: Prisma.AccessTokenWhereInput = {};
    if (filters.status === 'ACTIVE') {
      where.revokedAt = null;
      where.expiresAt = { gt: now };
    } else if (filters.status === 'EXPIRED') {
      where.revokedAt = null;
      where.expiresAt = { lte: now };
    } else if (filters.status === 'REVOKED') {
      where.revokedAt = { not: null };
    }
    const q = filters.q?.trim();
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { user: { name: { contains: q, mode: 'insensitive' } } },
        { user: { identifier: { contains: q, mode: 'insensitive' } } },
      ];
    }
    const pageSize = Math.min(filters.pageSize ?? DEFAULT_PAGE_SIZE, 100);
    const page = filters.page ?? 1;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.accessToken.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { id: true, name: true, identifier: true } } },
      }),
      this.prisma.accessToken.count({ where }),
    ]);
    const data: AdminAccessTokenResponseDto[] = rows.map((row) => ({
      ...this.toResponse(row, now),
      ownerUserId: row.user.id,
      ownerName: row.user.name,
      ownerIdentifier: row.user.identifier,
    }));
    return { data, page, pageSize, total, hasMore: page * pageSize < total };
  }

  /**
   * Revoca un token. Con `asAdmin` falso solo puede revocar los propios; uno
   * ajeno responde 404 (no delata que existe). Revocar uno ya revocado no
   * cambia nada ni vuelve a auditar.
   */
  async revoke(actor: CurrentActor, id: string, asAdmin: boolean): Promise<AccessTokenResponseDto> {
    const row = await this.prisma.accessToken.findUnique({ where: { id } });
    if (!row || (!asAdmin && row.userId !== actor.userId)) {
      throw new NotFoundException('No se encontró el token.');
    }
    const now = new Date();
    if (row.revokedAt !== null) {
      return this.toResponse(row, now);
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.accessToken.update({
        where: { id },
        data: { revokedAt: now, revokedByUserId: actor.userId },
      });
      await this.audit.record(tx, {
        actorUserId: actor.userId,
        action: 'REVOKE',
        objectType: 'ACCESS_TOKEN',
        objectId: id,
        scopeProcessId: null,
        before: null,
        after: { name: row.name, expiresAt: row.expiresAt.toISOString() },
      });
      return result;
    });
    return this.toResponse(updated, now);
  }

  /**
   * Resuelve el actor de un valor `cphpat_…`: existe, no está revocado ni
   * vencido y su dueño sigue activo. Devuelve null en cualquier otro caso.
   */
  async authenticate(raw: string): Promise<CurrentActor | null> {
    if (!isAccessTokenValue(raw)) return null;
    const row = await this.prisma.accessToken.findUnique({
      where: { tokenHash: hashToken(raw) },
      include: { user: { select: { identifier: true } } },
    });
    const now = new Date();
    if (!row || row.revokedAt !== null || row.expiresAt.getTime() <= now.getTime()) {
      return null;
    }
    const actor = await loadActorByIdentifier(this.prisma, row.user.identifier);
    if (!actor) return null;
    this.touchLastUsed(row.id, row.lastUsedAt, now);
    return { ...actor, accessTokenId: row.id };
  }

  /** Marca el último uso sin esperar y sin que un fallo rompa la petición. */
  private touchLastUsed(id: string, lastUsedAt: Date | null, now: Date): void {
    if (lastUsedAt !== null && now.getTime() - lastUsedAt.getTime() < LAST_USED_REFRESH_MS) {
      return;
    }
    try {
      const pending = this.prisma.accessToken.update({ where: { id }, data: { lastUsedAt: now } });
      void Promise.resolve(pending).catch(() => undefined);
    } catch {
      // Un fallo al registrar el uso no debe afectar a la autenticación.
    }
  }

  private toResponse(row: TokenRow, now: Date): AccessTokenResponseDto {
    return {
      id: row.id,
      name: row.name,
      status: computeAccessTokenStatus(row, now),
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      lastUsedAt: row.lastUsedAt,
      revokedAt: row.revokedAt,
    };
  }
}
