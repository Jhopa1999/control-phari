import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AccessTokenService } from './access-token.service';
import { ACCESS_TOKEN_PREFIX } from './access-token.util';
import { hashToken } from './auth-token.util';
import { CurrentActor } from './current-actor';

const DAY = 24 * 60 * 60 * 1000;

type Row = {
  id: string;
  userId: string;
  name: string;
  tokenHash: string;
  expiresAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  revokedByUserId: string | null;
  createdAt: Date;
};

function setup(options: { maxDays?: string | null; userActive?: boolean } = {}) {
  const rows: Row[] = [];
  let seq = 0;
  const accessToken = {
    count: jest.fn(async ({ where }: { where: { userId: string; expiresAt: { gt: Date } } }) =>
      rows.filter((r) => r.userId === where.userId && r.revokedAt === null && r.expiresAt > where.expiresAt.gt).length,
    ),
    create: jest.fn(async ({ data }: { data: Partial<Row> }) => {
      const row: Row = {
        id: `t${++seq}`,
        lastUsedAt: null,
        revokedAt: null,
        revokedByUserId: null,
        createdAt: new Date(),
        ...data,
      } as Row;
      rows.push(row);
      return row;
    }),
    findMany: jest.fn(async ({ where }: { where: { userId: string } }) =>
      rows.filter((r) => r.userId === where.userId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    ),
    findUnique: jest.fn(async ({ where }: { where: { id?: string; tokenHash?: string } }) => {
      const row = rows.find((r) => (where.id ? r.id === where.id : r.tokenHash === where.tokenHash));
      return row ? { ...row, user: { identifier: 'u@demo.local' } } : null;
    }),
    update: jest.fn(async ({ where, data }: { where: { id: string }; data: Partial<Row> }) => {
      const row = rows.find((r) => r.id === where.id) as Row;
      Object.assign(row, data);
      return row;
    }),
  };
  const catalogItem = {
    findFirst: jest.fn(async () => (options.maxDays == null ? null : { id: 'c1', label: options.maxDays })),
    update: jest.fn(),
    create: jest.fn(),
  };
  const user = {
    findFirst: jest.fn(async () => ({
      id: 'u1',
      identifier: 'u@demo.local',
      name: 'Una Persona',
      active: options.userActive ?? true,
      isAdmin: false,
      mustChangePassword: false,
      grants: [],
    })),
  };
  const prisma: Record<string, unknown> = { accessToken, catalogItem, user };
  prisma.$transaction = jest.fn(async (arg: unknown) =>
    typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as Promise<unknown>[]),
  );
  const record = jest.fn(async () => undefined);
  const audit = { record } as unknown as AuditService;
  const service = new AccessTokenService(prisma as unknown as PrismaService, audit);
  return { service, rows, accessToken, catalogItem, record };
}

const owner = { userId: 'u1' } as unknown as CurrentActor;
const other = { userId: 'u2' } as unknown as CurrentActor;
const admin = { userId: 'a1' } as unknown as CurrentActor;

describe('AccessTokenService.create', () => {
  it('devuelve el valor una sola vez y guarda solo el hash', async () => {
    const { service, rows } = setup();
    const created = await service.create(owner, { name: '  MCP portátil ', durationDays: 90 });
    expect(created.token.startsWith(ACCESS_TOKEN_PREFIX)).toBe(true);
    expect(rows[0].tokenHash).toBe(hashToken(created.token));
    expect(JSON.stringify(rows[0])).not.toContain(created.token);
    expect(created.name).toBe('MCP portátil');
    const [listed] = await service.listMine(owner);
    expect(JSON.stringify(listed)).not.toContain(created.token);
    expect(listed).not.toHaveProperty('token');
    expect(listed).not.toHaveProperty('tokenHash');
  });

  it('el vencimiento es ahora + la duración elegida', async () => {
    const { service } = setup();
    const before = Date.now();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    const diff = created.expiresAt.getTime() - before;
    expect(diff).toBeGreaterThanOrEqual(30 * DAY);
    expect(diff).toBeLessThan(30 * DAY + 5000);
  });

  it('rechaza una duración fuera de la lista y un nombre vacío con 400', async () => {
    const { service } = setup();
    await expect(service.create(owner, { name: 'a', durationDays: 45 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create(owner, { name: '   ', durationDays: 30 })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza una duración mayor que el tope y dice el tope', async () => {
    const { service } = setup({ maxDays: '90' });
    await expect(service.create(owner, { name: 'a', durationDays: 180 })).rejects.toThrow('90 días');
    await expect(service.create(owner, { name: 'a', durationDays: 90 })).resolves.toBeDefined();
  });

  it('sin parámetro el tope es 365', async () => {
    const { service } = setup({ maxDays: null });
    await expect(service.getMaxDays()).resolves.toBe(365);
    await expect(service.create(owner, { name: 'a', durationDays: 365 })).resolves.toBeDefined();
  });

  it('bajar el tope no cambia los tokens existentes', async () => {
    const { service, rows } = setup({ maxDays: '365' });
    const created = await service.create(owner, { name: 'a', durationDays: 365 });
    const expiresBefore = rows[0].expiresAt.getTime();
    await service.updateMaxDays(admin, 30);
    expect(rows[0].expiresAt.getTime()).toBe(expiresBefore);
    expect(created.status).toBe('ACTIVE');
  });

  it('el décimo activo pasa y el undécimo da 409; vencidos y revocados no cuentan', async () => {
    const { service, rows } = setup();
    for (let i = 0; i < 10; i++) {
      await service.create(owner, { name: `t${i}`, durationDays: 30 });
    }
    await expect(service.create(owner, { name: 'extra', durationDays: 30 })).rejects.toBeInstanceOf(ConflictException);
    rows[0].expiresAt = new Date(Date.now() - 1000);
    rows[1].revokedAt = new Date();
    await expect(service.create(owner, { name: 'ok1', durationDays: 30 })).resolves.toBeDefined();
    await expect(service.create(owner, { name: 'ok2', durationDays: 30 })).resolves.toBeDefined();
    await expect(service.create(owner, { name: 'no', durationDays: 30 })).rejects.toBeInstanceOf(ConflictException);
  });

  it('audita CREATE sin valor ni hash', async () => {
    const { service, record } = setup();
    const created = await service.create(owner, { name: 'mi token', durationDays: 30 });
    expect(record).toHaveBeenCalledTimes(1);
    const input = record.mock.calls[0] as unknown[];
    const event = input[1] as { action: string; objectType: string; actorUserId: string };
    expect(event).toMatchObject({ action: 'CREATE', objectType: 'ACCESS_TOKEN', actorUserId: 'u1' });
    const serialized = JSON.stringify(event);
    expect(serialized).toContain('mi token');
    expect(serialized).not.toContain(created.token);
    expect(serialized).not.toContain(hashToken(created.token));
  });
});

describe('AccessTokenService.revoke', () => {
  it('el dueño revoca el suyo; queda REVOKED y se audita REVOKE', async () => {
    const { service, record } = setup();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    record.mockClear();
    const revoked = await service.revoke(owner, created.id, false);
    expect(revoked.status).toBe('REVOKED');
    expect((record.mock.calls[0] as unknown[])[1]).toMatchObject({ action: 'REVOKE', objectType: 'ACCESS_TOKEN' });
  });

  it('un administrador revoca el de otra persona y queda su id como revocador', async () => {
    const { service, rows } = setup();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    await service.revoke(admin, created.id, true);
    expect(rows[0].revokedByUserId).toBe('a1');
  });

  it('un token ajeno como no admin da 404', async () => {
    const { service } = setup();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    await expect(service.revoke(other, created.id, false)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.revoke(owner, 'no-existe', false)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('revocar uno ya revocado no vuelve a auditar', async () => {
    const { service, record } = setup();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    await service.revoke(owner, created.id, false);
    record.mockClear();
    await service.revoke(owner, created.id, false);
    expect(record).not.toHaveBeenCalled();
  });
});

describe('AccessTokenService.authenticate', () => {
  it('un token vigente resuelve el actor y marca accessTokenId', async () => {
    const { service } = setup();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    const actor = await service.authenticate(created.token);
    expect(actor?.identifier).toBe('u@demo.local');
    expect(actor?.accessTokenId).toBe(created.id);
  });

  it('desconocido, revocado, vencido o sin prefijo -> null', async () => {
    const { service, rows } = setup();
    const a = await service.create(owner, { name: 'a', durationDays: 30 });
    const b = await service.create(owner, { name: 'b', durationDays: 30 });
    await expect(service.authenticate(`${ACCESS_TOKEN_PREFIX}desconocido`)).resolves.toBeNull();
    await expect(service.authenticate('eyJ.jwt.valor')).resolves.toBeNull();
    await service.revoke(owner, a.id, false);
    await expect(service.authenticate(a.token)).resolves.toBeNull();
    rows[1].expiresAt = new Date(Date.now() - 1000);
    await expect(service.authenticate(b.token)).resolves.toBeNull();
  });

  it('usuario inactivo -> null', async () => {
    const { service } = setup({ userActive: false });
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    await expect(service.authenticate(created.token)).resolves.toBeNull();
  });

  it('actualiza lastUsedAt y no lo reescribe dentro de 5 minutos', async () => {
    const { service, rows, accessToken } = setup();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    await service.authenticate(created.token);
    expect(rows[0].lastUsedAt).toBeInstanceOf(Date);
    expect(accessToken.update).toHaveBeenCalledTimes(1);
    await service.authenticate(created.token);
    expect(accessToken.update).toHaveBeenCalledTimes(1);
    rows[0].lastUsedAt = new Date(Date.now() - 6 * 60 * 1000);
    await service.authenticate(created.token);
    expect(accessToken.update).toHaveBeenCalledTimes(2);
  });

  it('un error al actualizar lastUsedAt no rompe la autenticación', async () => {
    const { service, accessToken } = setup();
    const created = await service.create(owner, { name: 'a', durationDays: 30 });
    accessToken.update.mockRejectedValueOnce(new Error('BD caída'));
    await expect(service.authenticate(created.token)).resolves.not.toBeNull();
    accessToken.update.mockImplementationOnce(() => {
      throw new Error('síncrono');
    });
    const again = setup();
    const c2 = await again.service.create(owner, { name: 'a', durationDays: 30 });
    again.accessToken.update.mockImplementationOnce(() => {
      throw new Error('síncrono');
    });
    await expect(again.service.authenticate(c2.token)).resolves.not.toBeNull();
  });
});

describe('AccessTokenService.updateMaxDays', () => {
  it('actualiza el parámetro y audita CATALOG_ITEM UPDATE; el tope se refresca', async () => {
    const { service, catalogItem, record } = setup({ maxDays: '365' });
    await service.getMaxDays();
    await service.updateMaxDays(admin, 90);
    expect(catalogItem.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { label: '90', active: true } });
    expect((record.mock.calls[0] as unknown[])[1]).toMatchObject({ action: 'UPDATE', objectType: 'CATALOG_ITEM' });
    catalogItem.findFirst.mockResolvedValue({ id: 'c1', label: '90' } as never);
    await expect(service.getMaxDays()).resolves.toBe(90);
  });
});
