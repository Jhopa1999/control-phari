import { ClosureRequirementsService } from './closure-requirements.service';
import type { CurrentActor } from '../auth/current-actor';

const NOW = new Date('2026-12-23T10:00:00Z');

function req(id: string, name: string, over: Record<string, unknown> = {}) {
  return {
    id,
    scope: 'BASE',
    processId: null,
    name,
    instructions: null,
    guideFileKey: null,
    guideFileName: null,
    sortOrder: 1,
    active: true,
    exclusions: [] as Array<{ processId: string }>,
    ...over,
  };
}

function doc(requirementId: string, status: string, over: Record<string, unknown> = {}) {
  return {
    id: `d-${requirementId}-${status}`,
    number: 3,
    requirementId,
    title: 'Doc',
    status,
    reviewReason: null,
    createdAt: NOW,
    currentVersion: {
      id: 'v1',
      versionNumber: 1,
      kind: 'ARCHIVO',
      fileName: 'a.pdf',
      sizeBytes: 10,
      linkUrl: null,
    },
    ...over,
  };
}

const REQUEST = {
  id: 'r1',
  code: 'PRY-0001',
  title: 'Proyecto',
  mainProcessId: 'p-bi',
  assetId: 'a1',
  operationalState: 'EN_EJECUCION',
};

function build(opts: {
  requirements: ReturnType<typeof req>[];
  documents?: ReturnType<typeof doc>[];
  participants?: string[];
}) {
  const prisma = {
    closureDocumentRequirement: {
      findMany: jest.fn().mockImplementation(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          where.id
            ? opts.requirements.filter((r) => (where.id as { in: string[] }).in.includes(r.id))
            : opts.requirements.filter((r) => r.active),
        ),
      ),
    },
    requestParticipant: {
      findMany: jest
        .fn()
        .mockResolvedValue((opts.participants ?? ['p-bi']).map((processId) => ({ processId }))),
    },
    document: { findMany: jest.fn().mockResolvedValue(opts.documents ?? []) },
    catalogItem: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const notifications = {
    notifyGrouped: jest.fn().mockResolvedValue(undefined),
    processLeaders: jest.fn().mockImplementation((p: string) => Promise.resolve([`lider-${p}`])),
  };
  const service = new ClosureRequirementsService(prisma as never, notifications as never);
  return { service, prisma, notifications };
}

const BASE3 = [req('arq', 'Arquitectura'), req('acta', 'Acta de cierre'), req('man', 'Manual técnico')];

describe('ClosureRequirementsService.checklist', () => {
  it('sin documentos todos los requisitos quedan Pendientes con progreso 0 %', async () => {
    const { service } = build({ requirements: BASE3 });
    const list = await service.checklist(REQUEST);
    expect(list.items.map((i) => [i.name, i.status])).toEqual([
      ['Arquitectura', 'PENDIENTE'],
      ['Acta de cierre', 'PENDIENTE'],
      ['Manual técnico', 'PENDIENTE'],
    ]);
    expect(list.progress).toEqual({ total: 3, approved: 0, percent: 0 });
    expect(list.assetId).toBe('a1');
  });

  it('mapea Cargado, En aprobación, Rechazado y Aprobado con su documento', async () => {
    const { service } = build({
      requirements: [...BASE3, req('c4', 'Contrato', { scope: 'PROCESO', processId: 'p-bi' })],
      documents: [
        doc('arq', 'VIGENTE'),
        doc('acta', 'PENDIENTE_APROBACION'),
        doc('man', 'RECHAZADO', { reviewReason: 'Falta el diagrama' }),
        doc('c4', 'BORRADOR'),
      ],
    });
    const list = await service.checklist(REQUEST);
    const byName = Object.fromEntries(list.items.map((i) => [i.name, i]));
    expect(byName['Arquitectura'].status).toBe('APROBADO');
    expect(byName['Acta de cierre'].status).toBe('EN_APROBACION');
    expect(byName['Manual técnico'].status).toBe('RECHAZADO');
    expect(byName['Manual técnico'].document?.reviewReason).toBe('Falta el diagrama');
    expect(byName['Contrato'].status).toBe('CARGADO');
    expect(byName['Arquitectura'].document).toEqual(
      expect.objectContaining({ code: 'DOC-0003', kind: 'ARCHIVO', fileName: 'a.pdf' }),
    );
    expect(list.progress).toEqual({ total: 4, approved: 1, percent: 25 });
  });

  it('un requisito de otro proceso no se exige y uno de un participante sí', async () => {
    const requirements = [
      ...BASE3,
      req('bi', 'Plantilla BI', { scope: 'PROCESO', processId: 'p-bi' }),
      req('int', 'Contrato de datos', { scope: 'PROCESO', processId: 'p-int' }),
      req('ia', 'Ficha del modelo', { scope: 'PROCESO', processId: 'p-ia' }),
    ];
    const { service } = build({ requirements, participants: ['p-bi', 'p-int'] });
    const names = (await service.checklist(REQUEST)).items.map((i) => i.name);
    expect(names).toEqual(
      expect.arrayContaining(['Plantilla BI', 'Contrato de datos', 'Arquitectura']),
    );
    expect(names).not.toContain('Ficha del modelo');
  });

  it('un base excluido en todos los procesos involucrados no aparece', async () => {
    const requirements = [
      req('arq', 'Arquitectura', { exclusions: [{ processId: 'p-bi' }, { processId: 'p-int' }] }),
      req('man', 'Manual técnico', { exclusions: [{ processId: 'p-bi' }] }),
    ];
    const { service } = build({ requirements, participants: ['p-bi', 'p-int'] });
    expect((await service.checklist(REQUEST)).items.map((i) => i.name)).toEqual(['Manual técnico']);
  });

  it('un proyecto cerrado conserva a la vista el requisito ya cubierto aunque se haya desactivado', async () => {
    const { service } = build({
      requirements: [req('arq', 'Arquitectura'), req('old', 'Viejo', { active: false })],
      documents: [doc('old', 'VIGENTE')],
    });
    const open = await service.checklist(REQUEST);
    expect(open.items.map((i) => i.name)).toEqual(['Arquitectura']);
    const closed = await service.checklist({ ...REQUEST, operationalState: 'CERRADA' });
    expect(closed.items.map((i) => i.name).sort()).toEqual(['Arquitectura', 'Viejo']);
  });

  it('blockers nombra cada requisito sin aprobar', async () => {
    const { service } = build({ requirements: BASE3 });
    expect(
      service.blockers([
        { name: 'Arquitectura', status: 'APROBADO' },
        { name: 'Manual técnico', status: 'PENDIENTE' },
      ]),
    ).toEqual(['Falta aprobar: Manual técnico (sin cargar).']);
  });

  it('fileParams usa los valores de la maestra CIERRE_PARAM o los de por defecto', async () => {
    const { service, prisma } = build({ requirements: [] });
    await expect(service.fileParams()).resolves.toEqual(
      expect.objectContaining({ maxMb: 25, allowedExtensions: expect.arrayContaining(['pdf']) }),
    );
    prisma.catalogItem.findMany.mockResolvedValue([
      { code: 'ARCHIVO_MAX_MB', label: '10' },
      { code: 'TIPOS_ARCHIVO', label: 'pdf, zip' },
    ]);
    await expect(service.fileParams()).resolves.toEqual({
      maxMb: 10,
      allowedExtensions: ['pdf', 'zip'],
    });
  });
});

describe('ClosureRequirementsService.notifyDocsPending (CLOSURE_DOCS_PENDING)', () => {
  const actor = { userId: 'quien-termina' } as unknown as CurrentActor;

  it('avisa agrupado a los líderes de los procesos involucrados cuando aún faltan documentos', async () => {
    const { service, notifications } = build({
      requirements: BASE3,
      documents: [doc('arq', 'VIGENTE')],
      participants: ['p-bi', 'p-int'],
    });
    await service.notifyDocsPending(actor, REQUEST);
    expect(notifications.notifyGrouped).toHaveBeenCalledTimes(1);
    const arg = notifications.notifyGrouped.mock.calls[0][0];
    expect(arg.type).toBe('CLOSURE_DOCS_PENDING');
    expect(arg.excludeUserId).toBe('quien-termina');
    expect([...arg.userIds].sort()).toEqual(['lider-p-bi', 'lider-p-int']);
    expect(arg.link.startsWith(arg.linkPrefix)).toBe(true);
    const text = arg.build(3);
    expect(text.title).toBe('3 proyectos con documentos de cierre pendientes');
    expect(text.message).toContain('PRY-0001');
    expect(text.message).toContain('Acta de cierre');
    expect(text.message).toContain('Manual técnico');
    expect(text.message).not.toContain('Arquitectura');
    expect(arg.build(1).title).toBe('1 proyecto con documentos de cierre pendientes');
  });

  it('no avisa si todos los documentos están aprobados', async () => {
    const { service, notifications } = build({
      requirements: [req('arq', 'Arquitectura')],
      documents: [doc('arq', 'VIGENTE')],
    });
    await service.notifyDocsPending(actor, REQUEST);
    expect(notifications.notifyGrouped).not.toHaveBeenCalled();
  });

  it('un fallo interno no se propaga (efecto secundario)', async () => {
    const { service, prisma } = build({ requirements: BASE3 });
    prisma.closureDocumentRequirement.findMany.mockRejectedValue(new Error('db down'));
    await expect(service.notifyDocsPending(actor, REQUEST)).resolves.toBeUndefined();
  });
});
describe('ClosureRequirementsService.pendingDocuments', () => {
  const BI_REQ = { ...REQUEST, title: 'Proyecto' };
  const withBiContract = [
    ...BASE3,
    req('c4', 'Plantilla de BI', { scope: 'PROCESO', processId: 'p-bi' }),
    req('c5', 'Contrato de datos', { scope: 'PROCESO', processId: 'p-int' }),
  ];
  it('lista lo pendiente, cargado o rechazado (rechazados primero) y omite aprobados y en aprobación', async () => {
    const { service } = build({
      requirements: withBiContract,
      participants: ['p-bi', 'p-int'],
      documents: [
        doc('arq', 'VIGENTE'),
        doc('acta', 'PENDIENTE_APROBACION'),
        doc('c4', 'BORRADOR'),
        doc('c5', 'RECHAZADO', { reviewReason: 'Falta el esquema' }),
      ],
    });
    const out = await service.pendingDocuments([BI_REQ], null);
    expect(out.totalDocuments).toBe(3);
    expect(out.projects).toHaveLength(1);
    const p = out.projects[0];
    expect(p.requestCode).toBe('PRY-0001');
    expect(p.requestTitle).toBe('Proyecto');
    expect(p.hasRejected).toBe(true);
    expect(p.progress).toEqual({ total: 5, approved: 1, percent: 20 });
    expect(p.items.map((i) => [i.name, i.status])).toEqual([
      ['Contrato de datos', 'RECHAZADO'],
      ['Manual técnico', 'PENDIENTE'],
      ['Plantilla de BI', 'CARGADO'],
    ]);
    expect(p.items[0].reviewReason).toBe('Falta el esquema');
  });
  it('a quien no es jefe le muestra los base y solo los requisitos de sus procesos', async () => {
    const { service } = build({
      requirements: withBiContract,
      participants: ['p-bi', 'p-int'],
    });
    const out = await service.pendingDocuments([BI_REQ], new Set(['p-int']));
    expect(out.projects[0].items.map((i) => i.name).sort()).toEqual([
      'Acta de cierre',
      'Arquitectura',
      'Contrato de datos',
      'Manual técnico',
    ]);
    // El progreso es el del proyecto completo, no el filtrado.
    expect(out.projects[0].progress.total).toBe(5);
  });
  it('omite los proyectos sin nada pendiente para esa persona', async () => {
    const { service } = build({
      requirements: BASE3,
      documents: [doc('arq', 'VIGENTE'), doc('acta', 'VIGENTE'), doc('man', 'PENDIENTE_APROBACION')],
    });
    const out = await service.pendingDocuments([BI_REQ], null);
    expect(out).toEqual({ totalDocuments: 0, projects: [] });
  });
});