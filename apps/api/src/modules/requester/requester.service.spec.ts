import { BadRequestException, ConflictException } from '@nestjs/common';
import { RequesterService, requesterNameKey } from './requester.service';
import type { CurrentActor } from '../auth/current-actor';

const actor = { userId: 'u1' } as unknown as CurrentActor;

function build(overrides: {
  area?: { active: boolean } | null;
  duplicate?: { id: string } | null;
}) {
  const created = {
    id: 'r1',
    name: 'Ana Pérez',
    areaId: 'a1',
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    area: { name: 'Finanzas', active: true },
  };
  const tx = { requester: { create: jest.fn().mockResolvedValue(created) } };
  const prisma = {
    area: {
      findFirst: jest
        .fn()
        .mockResolvedValue(overrides.area === undefined ? { active: true } : overrides.area),
    },
    requester: {
      findFirst: jest.fn().mockResolvedValue(overrides.duplicate ?? null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new RequesterService(prisma as never, audit as never);
  return { service, prisma, tx, audit };
}

describe('RequesterService', () => {
  it('normaliza la clave de unicidad sin tildes ni mayúsculas', () => {
    expect(requesterNameKey('  Ana   PÉREZ ')).toBe('ana perez');
  });

  it('crea un solicitante asociado a un área activa y audita', async () => {
    const { service, tx, audit } = build({});
    const res = await service.create(actor, { name: ' Ana Pérez ', email: 'ana@empresa.com', areaId: 'a1' });
    expect(res.areaName).toBe('Finanzas');
    expect(tx.requester.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { name: 'Ana Pérez', nameKey: 'ana perez', email: 'ana@empresa.com', areaId: 'a1' },
      }),
    );
    expect(audit.record).toHaveBeenCalled();
  });

  it('guarda el correo en minúsculas y sin espacios', async () => {
    const { service, tx } = build({});
    await service.create(actor, { name: 'Ana Pérez', email: '  ANA@Empresa.com ', areaId: 'a1' });
    expect(tx.requester.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ email: 'ana@empresa.com' }) }),
    );
  });
  it.each([undefined, '', '   ', 'sin-arroba', 'a@b', 'a b@c.com', 'a@@c.com'])(
    'crear sin correo o con uno inválido (%p) responde 400 y no guarda',
    async (email) => {
      const { service, tx } = build({});
      await expect(
        service.create(actor, { name: 'Ana', email: email as string, areaId: 'a1' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tx.requester.create).not.toHaveBeenCalled();
    },
  );
  it('rechaza un área inexistente o inactiva', async () => {
    await expect(
      build({ area: null }).service.create(actor, { name: 'X', email: 'ana@empresa.com', areaId: 'a1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      build({ area: { active: false } }).service.create(actor, { name: 'X', email: 'ana@empresa.com', areaId: 'a1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza solicitantes duplicados (409)', async () => {
    const { service, tx } = build({ duplicate: { id: 'other' } });
    await expect(
      service.create(actor, { name: 'ana pérez', email: 'ana@empresa.com', areaId: 'a1' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.requester.create).not.toHaveBeenCalled();
  });

  it('busca el duplicado por nombre y área (mismo nombre en otra área es válido)', async () => {
    const { service, prisma } = build({});
    await service.create(actor, { name: 'Ana Pérez', email: 'ana@empresa.com', areaId: 'a2' });
    expect(prisma.requester.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { nameKey: 'ana perez', areaId: 'a2' } }),
    );
  });

  it('el mensaje del 409 nombra el área', async () => {
    const { service } = build({ duplicate: { id: 'other' } });
    await expect(
      service.create(actor, { name: 'Ana Pérez', email: 'ana@empresa.com', areaId: 'a1' }),
    ).rejects.toThrow('Ya existe un solicitante con ese nombre en esa área.');
  });

  describe('update', () => {
    function buildUpdate(duplicate: { id: string } | null, email: string | null = 'ana@empresa.com') {
      const existing = {
        id: 'r1',
        name: 'Ana Pérez',
        email,
        nameKey: 'ana perez',
        areaId: 'a1',
        active: true,
      };
      const row = {
        ...existing,
        areaId: 'a2',
        createdAt: new Date(),
        updatedAt: new Date(),
        area: { name: 'Otra', active: true },
      };
      const tx = { requester: { update: jest.fn().mockResolvedValue(row) } };
      const prisma = {
        area: { findFirst: jest.fn().mockResolvedValue({ active: true }) },
        requester: {
          findFirst: jest
            .fn()
            .mockResolvedValueOnce(existing)
            .mockResolvedValue(duplicate),
        },
        $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
      };
      const audit = { record: jest.fn().mockResolvedValue(undefined) };
      return { service: new RequesterService(prisma as never, audit as never), prisma, tx };
    }

    it('mover a un área con homónimo responde 409', async () => {
      const { service, tx } = buildUpdate({ id: 'other' });
      await expect(service.update(actor, 'r1', { areaId: 'a2' })).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(tx.requester.update).not.toHaveBeenCalled();
    });

    it('mover a un área sin homónimo comprueba con el nombre actual y el área nueva', async () => {
      const { service, prisma } = buildUpdate(null);
      await service.update(actor, 'r1', { areaId: 'a2' });
      expect(prisma.requester.findFirst).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { nameKey: 'ana perez', areaId: 'a2', id: { not: 'r1' } },
        }),
      );
    });

    it('un solicitante histórico sin correo no se edita sin completarlo (400)', async () => {
      const { service, tx } = buildUpdate(null, null);
      await expect(service.update(actor, 'r1', { name: 'Ana P.' })).rejects.toThrow(
        'El correo del solicitante es obligatorio.',
      );
      expect(tx.requester.update).not.toHaveBeenCalled();
    });
    it('un solicitante sin correo se completa al editar, con el correo normalizado', async () => {
      const { service, tx } = buildUpdate(null, null);
      await service.update(actor, 'r1', { email: '  Ana.Perez@Empresa.COM ' });
      expect(tx.requester.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ email: 'ana.perez@empresa.com' }),
        }),
      );
    });
    it('activar o desactivar no exige el correo', async () => {
      const { service, tx } = buildUpdate(null, null);
      await service.update(actor, 'r1', { active: false });
      expect(tx.requester.update).toHaveBeenCalled();
    });
    it('un correo inválido al editar responde 400', async () => {
      const { service } = buildUpdate(null);
      await expect(service.update(actor, 'r1', { email: 'no-es-correo' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
    it('no comprueba duplicados si no cambian ni nombre ni área', async () => {
      const { service, prisma } = buildUpdate(null);
      await service.update(actor, 'r1', { active: false });
      expect(prisma.requester.findFirst).toHaveBeenCalledTimes(1);
    });
  });
});

describe('RequesterService.findMany · filtro «Sin correo»', () => {
  function buildList() {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'r1',
        name: 'Ana Histórica',
        areaId: 'a1',
        email: null,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        area: { name: 'Finanzas', active: true },
      },
    ]);
    const service = new RequesterService({ requester: { findMany } } as never, {} as never);
    return { service, findMany };
  }

  it('withoutEmail=true consulta solo a los solicitantes sin correo y los devuelve con email nulo', async () => {
    const { service, findMany } = buildList();
    const res = await service.findMany({ withoutEmail: true });
    expect(findMany.mock.calls[0][0].where).toEqual({ email: null });
    expect(res[0].email).toBeNull();
  });

  it('withoutEmail=false consulta solo a los que ya tienen correo', async () => {
    const { service, findMany } = buildList();
    await service.findMany({ withoutEmail: false });
    expect(findMany.mock.calls[0][0].where).toEqual({ email: { not: null } });
  });

  it('sin withoutEmail no filtra por correo y respeta los demás filtros', async () => {
    const { service, findMany } = buildList();
    await service.findMany({ active: true, areaId: 'a1' });
    expect(findMany.mock.calls[0][0].where).toEqual({ active: true, areaId: 'a1' });
  });
});