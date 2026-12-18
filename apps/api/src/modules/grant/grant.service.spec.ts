import {
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ChatProcessSyncService } from '../chat/chat-process-sync.service';
import { GrantService } from './grant.service';
import { CurrentActor } from '../auth/current-actor';
import { RoleCode } from '../auth/role-code';

type RoleDelegateMock = { findFirst: jest.Mock };
type UserDelegateMock = { findUnique: jest.Mock };
type ProcessDelegateMock = { findUnique: jest.Mock };
type GrantDelegateMock = {
  findMany: jest.Mock;
  findUnique: jest.Mock;
  create: jest.Mock;
  update: jest.Mock;
};

function createMocks() {
  const role: RoleDelegateMock = { findFirst: jest.fn() };
  const user: UserDelegateMock = { findUnique: jest.fn() };
  const process: ProcessDelegateMock = { findUnique: jest.fn() };
  const grant: GrantDelegateMock = {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  };
  const prismaObj: Record<string, unknown> = { role, user, process, grant };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) =>
    cb(prismaObj),
  );
  const prisma = prismaObj as unknown as PrismaService;
  const audit = { record: jest.fn() } as unknown as AuditService;
  const chatSync = { syncProcess: jest.fn(), syncUser: jest.fn() };
  const chatSyncService = chatSync as unknown as ChatProcessSyncService;
  const auditRecord = audit.record as unknown as jest.Mock;
  return { prisma, role, user, process, grant, audit, auditRecord, chatSync, chatSyncService };
}

function jefe(): CurrentActor {
  return {
    userId: 'uj',
    name: 'Ana Jefa',
    identifier: 'jefe@demo.local',
    grants: [],
    roleCodes: new Set([RoleCode.JEFE_AREA]),
    scopedProcessIds: new Set(['p1', 'p2']),
    isJefeArea: true,
    isLiderProceso: false,
    isAdmin: false,
  };
}

function admin(): CurrentActor {
  return {
    userId: 'ua',
    name: 'Alex Admin',
    identifier: 'admin@demo.local',
    grants: [],
    roleCodes: new Set([RoleCode.ADMIN]),
    scopedProcessIds: new Set(),
    isJefeArea: false,
    isLiderProceso: false,
    isAdmin: true,
  };
}

function makeGrant(overrides: Record<string, unknown> = {}) {
  const now = new Date('2026-01-01T00:00:00.000Z');
  return {
    id: 'g1',
    userId: 'u1',
    roleId: 'r1',
    processId: 'p1',
    active: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

const dto = {
  userId: 'u1',
  roleCode: RoleCode.LIDER_PROCESO,
  processId: 'p1',
};

describe('GrantService', () => {
  let service: GrantService;
  let mocks: ReturnType<typeof createMocks>;

  beforeEach(() => {
    mocks = createMocks();
    service = new GrantService(mocks.prisma, mocks.audit, mocks.chatSyncService);
  });

  describe('findMany', () => {
    it('filtra por scopedProcessIds del actor no-admin', async () => {
      mocks.grant.findMany.mockResolvedValue([]);
      await service.findMany(jefe(), {});
      const where = mocks.grant.findMany.mock.calls[0][0].where;
      expect(where.processId).toEqual({ in: ['p1', 'p2'] });
    });

    it('ADMIN ve todos los grants (sin filtro de proceso)', async () => {
      mocks.grant.findMany.mockResolvedValue([]);
      await service.findMany(admin(), {});
      const where = mocks.grant.findMany.mock.calls[0][0].where;
      expect(where.processId).toBeUndefined();
    });
  });

  describe('create', () => {
    it('roleCode ADMIN -> 403 (jerarquia evaluada antes que el Role, no 500)', async () => {
      await expect(
        service.create(jefe(), { ...dto, roleCode: RoleCode.ADMIN }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      // No se llega a resolver el Role: la jerarquia corta primero.
      expect(mocks.role.findFirst).not.toHaveBeenCalled();
    });

    it('rol no dominado por el actor -> 403', async () => {
      // JEFE_AREA (rango 3) no puede asignar JEFE_AREA (rango 3).
      await expect(
        service.create(jefe(), { ...dto, roleCode: RoleCode.JEFE_AREA }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mocks.role.findFirst).not.toHaveBeenCalled();
    });

    it('proceso fuera del alcance (no-admin) -> 403', async () => {
      mocks.role.findFirst.mockResolvedValue({ id: 'r1', code: dto.roleCode });
      mocks.user.findUnique.mockResolvedValue({ id: 'u1' });
      mocks.process.findUnique.mockResolvedValue({ id: 'pX' });
      await expect(
        service.create(jefe(), { ...dto, processId: 'pX' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('ADMIN esta exento del alcance por proceso', async () => {
      mocks.role.findFirst.mockResolvedValue({ id: 'r1', code: dto.roleCode });
      mocks.user.findUnique.mockResolvedValue({ id: 'u1' });
      mocks.process.findUnique.mockResolvedValue({ id: 'pX' });
      mocks.grant.findUnique.mockResolvedValue(null);
      mocks.grant.create.mockResolvedValue(makeGrant({ processId: 'pX' }));

      await service.create(admin(), { ...dto, processId: 'pX' });

      expect(mocks.grant.create).toHaveBeenCalledTimes(1);
    });

    it('roleCode sin fila Role -> 500 generico', async () => {
      mocks.role.findFirst.mockResolvedValue(null);
      await expect(service.create(jefe(), dto)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });

    it('user inexistente -> 404', async () => {
      mocks.role.findFirst.mockResolvedValue({ id: 'r1', code: dto.roleCode });
      mocks.user.findUnique.mockResolvedValue(null);
      mocks.process.findUnique.mockResolvedValue({ id: 'p1' });
      await expect(service.create(jefe(), dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('process inexistente -> 404', async () => {
      mocks.role.findFirst.mockResolvedValue({ id: 'r1', code: dto.roleCode });
      mocks.user.findUnique.mockResolvedValue({ id: 'u1' });
      mocks.process.findUnique.mockResolvedValue(null);
      await expect(service.create(jefe(), dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('grant activo duplicado -> 409', async () => {
      mocks.role.findFirst.mockResolvedValue({ id: 'r1', code: dto.roleCode });
      mocks.user.findUnique.mockResolvedValue({ id: 'u1' });
      mocks.process.findUnique.mockResolvedValue({ id: 'p1' });
      mocks.grant.findUnique.mockResolvedValue(makeGrant({ active: true }));
      await expect(service.create(jefe(), dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(mocks.grant.update).not.toHaveBeenCalled();
      expect(mocks.grant.create).not.toHaveBeenCalled();
    });

    it('grant inactivo -> reactivacion con AuditEvent action CREATE', async () => {
      mocks.role.findFirst.mockResolvedValue({ id: 'r1', code: dto.roleCode });
      mocks.user.findUnique.mockResolvedValue({ id: 'u1' });
      mocks.process.findUnique.mockResolvedValue({ id: 'p1' });
      mocks.grant.findUnique.mockResolvedValue(makeGrant({ active: false }));
      mocks.grant.update.mockResolvedValue(makeGrant({ active: true }));

      await service.create(jefe(), dto);

      expect(mocks.grant.update).toHaveBeenCalledTimes(1);
      expect(mocks.grant.create).not.toHaveBeenCalled();
      const audited = mocks.auditRecord.mock.calls[0][1];
      expect(audited.action).toBe('CREATE');
      expect(audited.objectType).toBe('GRANT');
      expect(audited.scopeProcessId).toBe('p1');
      expect(audited.before).toEqual({ active: false });
      expect(audited.after).toEqual({ active: true });
      // La persona entra al canal del proceso al reactivar el grant.
      expect(mocks.chatSync.syncProcess).toHaveBeenCalledWith('p1');
    });

    it('grant inexistente -> create con AuditEvent CREATE (before null)', async () => {
      mocks.role.findFirst.mockResolvedValue({ id: 'r1', code: dto.roleCode });
      mocks.user.findUnique.mockResolvedValue({ id: 'u1' });
      mocks.process.findUnique.mockResolvedValue({ id: 'p1' });
      mocks.grant.findUnique.mockResolvedValue(null);
      mocks.grant.create.mockResolvedValue(makeGrant());

      await service.create(jefe(), dto);

      expect(mocks.grant.create).toHaveBeenCalledTimes(1);
      const audited = mocks.auditRecord.mock.calls[0][1];
      expect(audited.action).toBe('CREATE');
      expect(audited.before).toBeNull();
      expect(mocks.chatSync.syncProcess).toHaveBeenCalledWith('p1');
    });
  });

  describe('revoke', () => {
    it('404 si el grant no existe', async () => {
      mocks.grant.findUnique.mockResolvedValue(null);
      await expect(service.revoke(jefe(), 'gX')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(mocks.grant.update).not.toHaveBeenCalled();
    });

    it('revoca (soft) con AuditEvent REVOKE', async () => {
      mocks.grant.findUnique.mockResolvedValue(
        makeGrant({ active: true, role: { code: RoleCode.LIDER_PROCESO } }),
      );
      mocks.grant.update.mockResolvedValue(makeGrant({ active: false }));

      await service.revoke(jefe(), 'g1');

      expect(mocks.grant.update.mock.calls[0][0].data).toEqual({
        active: false,
      });
      const audited = mocks.auditRecord.mock.calls[0][1];
      expect(audited.action).toBe('REVOKE');
      expect(audited.before).toEqual({ active: true });
      expect(audited.after).toEqual({ active: false });
      // La persona sale del canal del proceso al revocar el grant.
      expect(mocks.chatSync.syncProcess).toHaveBeenCalledWith('p1');
    });

    it('rol no dominado por el actor -> 403', async () => {
      // JEFE_AREA no puede revocar un grant de rol JEFE_AREA.
      mocks.grant.findUnique.mockResolvedValue(
        makeGrant({ role: { code: RoleCode.JEFE_AREA } }),
      );
      await expect(service.revoke(jefe(), 'g1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mocks.grant.update).not.toHaveBeenCalled();
    });

    it('role.code invalido (fuera del conjunto) -> 403', async () => {
      mocks.grant.findUnique.mockResolvedValue(
        makeGrant({ role: { code: 'DESCONOCIDO' } }),
      );
      await expect(service.revoke(jefe(), 'g1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mocks.grant.update).not.toHaveBeenCalled();
    });

    it('proceso fuera del alcance (no-admin) -> 403', async () => {
      mocks.grant.findUnique.mockResolvedValue(
        makeGrant({ processId: 'pX', role: { code: RoleCode.LIDER_PROCESO } }),
      );
      await expect(service.revoke(jefe(), 'g1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(mocks.grant.update).not.toHaveBeenCalled();
    });

    it('ADMIN esta exento del alcance por proceso al revocar', async () => {
      mocks.grant.findUnique.mockResolvedValue(
        makeGrant({ processId: 'pX', role: { code: RoleCode.JEFE_AREA } }),
      );
      mocks.grant.update.mockResolvedValue(
        makeGrant({ processId: 'pX', active: false }),
      );

      await service.revoke(admin(), 'g1');

      expect(mocks.grant.update).toHaveBeenCalledTimes(1);
    });
  });
});
