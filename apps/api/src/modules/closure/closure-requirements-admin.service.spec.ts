import 'reflect-metadata';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { ClosureRequirementsAdminService } from './closure-requirements-admin.service';
import { ClosureRequirementsController } from './closure-requirements.controller';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RoleCode } from '../auth/role-code';
import type { CurrentActor } from '../auth/current-actor';

function actor(role: RoleCode): CurrentActor {
  return {
    userId: `u-${role}`,
    isJefeArea: role === RoleCode.JEFE_AREA,
    isLiderProceso: role === RoleCode.LIDER_PROCESO,
    isAdmin: role === RoleCode.ADMIN,
    scopedProcessIds: new Set(['p1']),
    roleCodes: new Set([role]),
    grants: [],
  } as unknown as CurrentActor;
}

const NOW = new Date('2026-12-23T10:00:00Z');

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'req1',
    scope: 'BASE',
    processId: null,
    name: 'Arquitectura',
    nameKey: 'arquitectura',
    instructions: null,
    guideFileKey: null,
    guideFileName: null,
    guideContentType: null,
    guideSizeBytes: null,
    sortOrder: 1,
    active: true,
    createdAt: NOW,
    updatedAt: NOW,
    process: null,
    exclusions: [] as Array<{ processId: string }>,
    ...over,
  };
}

function build(opts: { existing?: ReturnType<typeof row> | null; duplicate?: boolean; processes?: number } = {}) {
  const created = row({ id: 'new', name: 'Contrato de datos', nameKey: 'contrato de datos', scope: 'PROCESO', processId: 'p-int', process: { code: 'INT', name: 'Integraciones' } });
  const tx = {
    closureDocumentRequirement: {
      create: jest.fn().mockResolvedValue(created),
      update: jest.fn().mockImplementation(({ data }) => row({ ...(opts.existing ?? {}), ...data })),
      findFirstOrThrow: jest.fn().mockResolvedValue(row({ exclusions: [{ processId: 'p-bi' }] })),
    },
    closureRequirementExclusion: {
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const prisma = {
    closureDocumentRequirement: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }: { where: Record<string, unknown> }) =>
          'nameKey' in where
            ? Promise.resolve(opts.duplicate ? { id: 'dup' } : null)
            : Promise.resolve(opts.existing === undefined ? row() : opts.existing),
        ),
      findMany: jest.fn().mockResolvedValue([row()]),
    },
    process: {
      findFirst: jest.fn().mockResolvedValue({ active: true }),
      count: jest.fn().mockResolvedValue(opts.processes ?? 1),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { record: jest.fn() };
  const storage = {
    put: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    presignDownload: jest.fn().mockResolvedValue({ url: 'https://s3.test/g', expiresInSeconds: 300 }),
  };
  const requirements = {
    fileParams: jest.fn().mockResolvedValue({ maxMb: 25, allowedExtensions: ['pdf', 'docx'] }),
  };
  const service = new ClosureRequirementsAdminService(
    prisma as never,
    audit as never,
    storage as never,
    requirements as never,
  );
  return { service, prisma, tx, audit, storage };
}

const CREATE_PROCESO = { scope: 'PROCESO', processId: 'p-int', name: ' Contrato de datos ' };

describe('ClosureRequirementsAdminService · permisos', () => {
  const writes: Array<[string, (s: ClosureRequirementsAdminService, a: CurrentActor) => Promise<unknown>]> = [
    ['create', (s, a) => s.create(a, CREATE_PROCESO)],
    ['update', (s, a) => s.update(a, 'req1', { name: 'Otro' })],
    ['setExclusions', (s, a) => s.setExclusions(a, 'req1', { processIds: ['p-bi'] })],
    ['uploadGuide', (s, a) => s.uploadGuide(a, 'req1', undefined)],
    ['removeGuide', (s, a) => s.removeGuide(a, 'req1')],
  ];

  it.each(writes)('%s: líder, integrante y ADMIN reciben 403 y no escriben', async (_name, call) => {
    for (const role of [RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE, RoleCode.ADMIN]) {
      const { service, tx, audit } = build();
      await expect(call(service, actor(role))).rejects.toBeInstanceOf(ForbiddenException);
      expect(tx.closureDocumentRequirement.create).not.toHaveBeenCalled();
      expect(tx.closureDocumentRequirement.update).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    }
  });

  it('el controlador exige JEFE_AREA en toda escritura y deja leer a los tres roles de área', () => {
    const proto = ClosureRequirementsController.prototype as unknown as Record<string, object>;
    const rolesOf = (handler: string): RoleCode[] =>
      (Reflect.getMetadata(ROLES_KEY, proto[handler]) as RoleCode[] | undefined) ??
      (Reflect.getMetadata(ROLES_KEY, ClosureRequirementsController) as RoleCode[]);
    for (const handler of ['create', 'update', 'setExclusions', 'uploadGuide', 'removeGuide']) {
      expect(rolesOf(handler)).toEqual([RoleCode.JEFE_AREA]);
    }
    for (const handler of ['list', 'downloadGuide']) {
      expect([...rolesOf(handler)].sort()).toEqual(
        [RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE].sort(),
      );
      expect(rolesOf(handler)).not.toContain(RoleCode.ADMIN);
    }
  });
});

describe('ClosureRequirementsAdminService · escritura del jefe', () => {
  const jefe = actor(RoleCode.JEFE_AREA);

  it('crea un requisito de proceso, lo audita como CLOSURE_REQUIREMENT y recorta el nombre', async () => {
    const { service, tx, audit } = build();
    const dto = await service.create(jefe, CREATE_PROCESO);
    expect(tx.closureDocumentRequirement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          scope: 'PROCESO',
          processId: 'p-int',
          name: 'Contrato de datos',
          nameKey: 'contrato de datos',
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        objectType: 'CLOSURE_REQUIREMENT',
        action: 'CREATE',
        scopeProcessId: 'p-int',
      }),
    );
    expect(dto.processCode).toBe('INT');
  });

  it('un requisito de proceso exige proceso; uno base no lo admite', async () => {
    await expect(
      build().service.create(jefe, { scope: 'PROCESO', name: 'X' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      build().service.create(jefe, { scope: 'BASE', processId: 'p-int', name: 'X' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('un nombre repetido en el mismo alcance responde 409', async () => {
    const { service, tx } = build({ duplicate: true });
    await expect(service.create(jefe, CREATE_PROCESO)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.closureDocumentRequirement.create).not.toHaveBeenCalled();
  });

  it('desactivar no borra: actualiza active y audita antes y después', async () => {
    const { service, tx, audit } = build({ existing: row() });
    await service.update(jefe, 'req1', { active: false });
    expect(tx.closureDocumentRequirement.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { active: false } }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        objectType: 'CLOSURE_REQUIREMENT',
        action: 'UPDATE',
        before: expect.objectContaining({ active: true }),
        after: expect.objectContaining({ active: false }),
      }),
    );
  });

  it('editar un requisito inexistente responde 404', async () => {
    const { service } = build({ existing: null });
    await expect(service.update(jefe, 'nope', { name: 'X' })).rejects.toThrow('No se encontró');
  });

  it('las exclusiones reemplazan el conjunto y solo valen para un requisito base', async () => {
    const { service, tx, audit } = build({ existing: row() });
    const dto = await service.setExclusions(jefe, 'req1', { processIds: ['p-bi', 'p-bi'] });
    expect(tx.closureRequirementExclusion.deleteMany).toHaveBeenCalledWith({
      where: { requirementId: 'req1', processId: { notIn: ['p-bi'] } },
    });
    expect(tx.closureRequirementExclusion.createMany).toHaveBeenCalledWith({
      data: [{ requirementId: 'req1', processId: 'p-bi' }],
      skipDuplicates: true,
    });
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ objectType: 'CLOSURE_REQUIREMENT', action: 'UPDATE' }),
    );
    expect(dto.excludedProcessIds).toEqual(['p-bi']);
    const proceso = build({ existing: row({ scope: 'PROCESO', processId: 'p-bi' }) });
    await expect(
      proceso.service.setExclusions(jefe, 'req1', { processIds: ['p-bi'] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('una exclusión con un proceso inexistente responde 400', async () => {
    const { service } = build({ existing: row(), processes: 0 });
    await expect(
      service.setExclusions(jefe, 'req1', { processIds: ['fantasma'] }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('el archivo guía valida tipo y se guarda en el almacenamiento privado', async () => {
    const { service, storage } = build({ existing: row() });
    const file = {
      originalname: 'plantilla.pdf',
      mimetype: 'application/pdf',
      size: 10,
      buffer: Buffer.from('x'),
    };
    await service.uploadGuide(jefe, 'req1', file);
    expect(storage.put).toHaveBeenCalledWith(
      expect.stringMatching(/^cierre\/requisitos\/req1\/guia-/),
      file.buffer,
      'application/pdf',
    );
    await expect(
      service.uploadGuide(jefe, 'req1', { ...file, originalname: 'x.zip', mimetype: 'application/zip' }),
    ).rejects.toThrow('Tipo de archivo no permitido');
    await expect(service.uploadGuide(jefe, 'req1', undefined)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('descargar la guía sin archivo responde 404; con archivo devuelve la URL prefirmada', async () => {
    await expect(build({ existing: row() }).service.downloadGuide('req1')).rejects.toThrow(
      'no tiene archivo guía',
    );
    const withGuide = build({
      existing: row({ guideFileKey: 'k', guideFileName: 'g.pdf', guideContentType: 'application/pdf' }),
    });
    await expect(withGuide.service.downloadGuide('req1')).resolves.toEqual({
      url: 'https://s3.test/g',
      expiresInSeconds: 300,
    });
  });
});
