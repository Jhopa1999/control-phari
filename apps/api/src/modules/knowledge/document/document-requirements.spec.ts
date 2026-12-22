import 'reflect-metadata';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { DocumentService } from './document.service';
import { DocumentStateService } from './document-state.service';
import { KnowledgeScopeService } from '../knowledge-scope.service';
import { RoleCode } from '../../auth/role-code';
import type { CurrentActor } from '../../auth/current-actor';

const now = new Date('2026-12-23T10:00:00Z');

function lider(scoped = ['p1']): CurrentActor {
  return {
    userId: 'ul',
    name: 'Líder',
    identifier: 'lider@demo.local',
    grants: scoped.map((p) => ({
      processId: p,
      processCode: p,
      processName: p,
      roleCode: RoleCode.LIDER_PROCESO,
      roleName: 'LIDER_PROCESO',
    })),
    roleCodes: new Set([RoleCode.LIDER_PROCESO]),
    scopedProcessIds: new Set(scoped),
    isJefeArea: false,
    isLiderProceso: true,
    isAdmin: false,
  } as unknown as CurrentActor;
}

function integrante(): CurrentActor {
  return {
    ...(lider() as object),
    userId: 'ui',
    grants: [
      { processId: 'p1', processCode: 'p1', processName: 'p1', roleCode: RoleCode.INTEGRANTE, roleName: 'I' },
    ],
    roleCodes: new Set([RoleCode.INTEGRANTE]),
    isLiderProceso: false,
  } as unknown as CurrentActor;
}

const PDF = {
  originalname: 'Manual tecnico.pdf',
  mimetype: 'application/pdf',
  size: 1024,
  buffer: Buffer.from('pdf'),
};

function assetRow(over: Record<string, unknown> = {}) {
  return { id: 'a1', processId: 'p1', status: 'ACTIVO', visibilities: [], ...over };
}

function docRow(over: Record<string, unknown> = {}) {
  return {
    id: 'd1',
    number: 5,
    assetId: 'a1',
    title: 'Manual técnico',
    categoryCode: 'CIERRE',
    status: 'BORRADOR',
    currentVersionId: 'v1',
    requestId: 'r1',
    requirementId: 'req1',
    createdAt: now,
    updatedAt: now,
    submittedAt: null,
    submittedByUserId: null,
    reviewedAt: null,
    reviewedByUserId: null,
    reviewReason: null,
    currentVersion: {
      id: 'v1',
      versionNumber: 1,
      authorUserId: 'ul',
      createdAt: now,
      kind: 'ARCHIVO',
      fileName: 'Manual tecnico.pdf',
      sizeBytes: 1024,
      linkUrl: null,
    },
    asset: { name: 'Activo', number: 7 },
    request: { code: 'PRY-0001', title: 'Proyecto', deletedAt: null },
    ...over,
  };
}

function versionRow(over: Record<string, unknown> = {}) {
  return {
    id: 'v1',
    documentId: 'd1',
    versionNumber: 1,
    content: '',
    kind: 'ARCHIVO',
    fileKey: 'proyectos/r1/cierre/d1/v1/x-Manual_tecnico.pdf',
    fileName: 'Manual tecnico.pdf',
    contentType: 'application/pdf',
    sizeBytes: 1024,
    linkUrl: null,
    authorUserId: 'ul',
    createdAt: now,
    ...over,
  };
}

function build(opts: { applicable?: string[]; activeDoc?: boolean; requestState?: string } = {}) {
  const prismaObj: Record<string, any> = {
    asset: { findFirst: jest.fn().mockResolvedValue(assetRow()) },
    request: {
      findMany: jest.fn().mockResolvedValue([{ id: 'r1' }]),
      findFirst: jest
        .fn()
        .mockResolvedValue({ operationalState: opts.requestState ?? 'EN_EJECUCION', mainProcessId: 'p1' }),
    },
    catalogItem: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
    document: {
      findFirst: jest
        .fn()
        .mockImplementation(({ where }: { where: Record<string, unknown> }) => {
          // Búsqueda del documento activo del requisito vs. lectura del documento.
          if ('requirementId' in where) {
            return Promise.resolve(opts.activeDoc ? { id: 'otro' } : null);
          }
          return Promise.resolve(docRow());
        }),
      create: jest.fn().mockImplementation(({ data }) => docRow({ id: data.id })),
      update: jest.fn().mockResolvedValue(docRow()),
    },
    documentVersion: {
      findFirst: jest.fn().mockResolvedValue(versionRow()),
      create: jest.fn().mockResolvedValue(versionRow()),
      aggregate: jest.fn().mockResolvedValue({ _max: { versionNumber: 1 } }),
    },
  };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prismaObj));
  const audit = { record: jest.fn() };
  const storage = {
    put: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    presignDownload: jest.fn().mockResolvedValue({ url: 'https://s3.test/x', expiresInSeconds: 300 }),
  };
  const requirements = {
    applicableFor: jest
      .fn()
      .mockResolvedValue((opts.applicable ?? ['req1']).map((id) => ({ id }))),
    fileParams: jest.fn().mockResolvedValue({
      maxMb: 1,
      allowedExtensions: ['pdf', 'docx', 'zip'],
    }),
  };
  const service = new DocumentService(
    prismaObj as never,
    audit as never,
    new KnowledgeScopeService(),
    new DocumentStateService(),
    { notify: jest.fn(), areaHeadsForProcess: jest.fn().mockResolvedValue([]), processLeaders: jest.fn().mockResolvedValue([]) } as never,
    storage as never,
    requirements as never,
  );
  return { service, prismaObj, audit, storage, requirements };
}

const UPLOAD = { assetId: 'a1', requestId: 'r1', requirementId: 'req1', title: 'Manual técnico' };

describe('DocumentService · documentos como archivo o enlace (BL-099)', () => {
  describe('uploadDocument', () => {
    it('guarda el archivo en proyectos/{requestId}/cierre/{documentId}/v1 y crea la versión ARCHIVO ligada al requisito', async () => {
      const { service, storage, prismaObj } = build();
      await service.uploadDocument(lider(), UPLOAD, PDF);
      const key = storage.put.mock.calls[0][0] as string;
      const created = prismaObj.document.create.mock.calls[0][0].data;
      expect(key).toMatch(new RegExp(`^proyectos/r1/cierre/${created.id}/v1/`));
      expect(key).toMatch(/Manual_tecnico\.pdf$/);
      expect(storage.put).toHaveBeenCalledWith(key, PDF.buffer, 'application/pdf');
      expect(created).toEqual(
        expect.objectContaining({
          requestId: 'r1',
          requirementId: 'req1',
          categoryCode: 'CIERRE',
          status: 'BORRADOR',
        }),
      );
      expect(prismaObj.documentVersion.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          kind: 'ARCHIVO',
          content: '',
          fileKey: key,
          fileName: 'Manual tecnico.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024,
          versionNumber: 1,
        }),
      });
    });

    it('un archivo vacío, demasiado grande o de otro tipo responde 400 y no sube nada', async () => {
      const { service, storage } = build();
      await expect(service.uploadDocument(lider(), UPLOAD, undefined)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        service.uploadDocument(lider(), UPLOAD, { ...PDF, size: 2 * 1024 * 1024 }),
      ).rejects.toThrow(/tamaño máximo/);
      await expect(
        service.uploadDocument(lider(), UPLOAD, {
          ...PDF,
          originalname: 'macro.xlsx',
          mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
      ).rejects.toThrow(/Extensiones válidas/);
      expect(storage.put).not.toHaveBeenCalled();
    });

    it('un requisito que no aplica al proyecto responde 400', async () => {
      const { service, storage } = build({ applicable: ['otro'] });
      await expect(service.uploadDocument(lider(), UPLOAD, PDF)).rejects.toThrow(
        'Ese documento no es requerido para este proyecto.',
      );
      expect(storage.put).not.toHaveBeenCalled();
    });

    it('ya existe un documento activo para el requisito: 409 y no sube el archivo', async () => {
      const { service, storage } = build({ activeDoc: true });
      await expect(service.uploadDocument(lider(), UPLOAD, PDF)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(storage.put).not.toHaveBeenCalled();
    });

    it('si falla el registro en la base, borra el objeto huérfano', async () => {
      const { service, storage, prismaObj } = build();
      prismaObj.document.create.mockRejectedValue(new Error('db down'));
      await expect(service.uploadDocument(lider(), UPLOAD, PDF)).rejects.toThrow('db down');
      expect(storage.remove).toHaveBeenCalledWith(storage.put.mock.calls[0][0]);
    });

    it('un choque con el índice único parcial se traduce a 409', async () => {
      const { service, prismaObj } = build();
      prismaObj.document.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: 'x' }),
      );
      await expect(service.uploadDocument(lider(), UPLOAD, PDF)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('respeta los permisos de Documentos: un integrante no carga en un activo vigente (403)', async () => {
      const { service } = build();
      await expect(service.uploadDocument(integrante(), UPLOAD, PDF)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('el líder de un proceso de visibilidad del activo también carga (PR #148)', async () => {
      const { service, prismaObj } = build();
      prismaObj.asset.findFirst.mockResolvedValue(assetRow({ visibilities: [{ processId: 'p2' }] }));
      await expect(service.uploadDocument(lider(['p2']), UPLOAD, PDF)).resolves.toBeDefined();
    });

    it('un proyecto cerrado no admite cargas (409)', async () => {
      const { service } = build({ requestState: 'CERRADA' });
      await expect(service.uploadDocument(lider(), UPLOAD, PDF)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('createDocument con enlace o requisito', () => {
    it('un enlace cubre un requisito: versión ENLACE sin archivo', async () => {
      const { service, prismaObj, storage } = build();
      await service.createDocument(lider(), {
        assetId: 'a1',
        requestId: 'r1',
        requirementId: 'req1',
        title: 'Manual técnico',
        kind: 'ENLACE',
        linkUrl: ' https://wiki.empresa.com/manual ',
      });
      expect(storage.put).not.toHaveBeenCalled();
      expect(prismaObj.documentVersion.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          kind: 'ENLACE',
          content: '',
          linkUrl: 'https://wiki.empresa.com/manual',
        }),
      });
    });

    it('un enlace que no es http o https responde 400', async () => {
      const { service } = build();
      await expect(
        service.createDocument(lider(), {
          assetId: 'a1',
          title: 'X',
          kind: 'ENLACE',
          linkUrl: 'javascript:alert(1)',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('un documento de requisito no puede ser de texto', async () => {
      const { service } = build();
      await expect(
        service.createDocument(lider(), { ...UPLOAD, content: 'texto' }),
      ).rejects.toThrow('se cargan como archivo o enlace');
    });

    it('un requisito exige proyecto', async () => {
      const { service } = build();
      await expect(
        service.createDocument(lider(), {
          assetId: 'a1',
          title: 'X',
          requirementId: 'req1',
          kind: 'ENLACE',
          linkUrl: 'https://a.com',
        }),
      ).rejects.toThrow('debe pertenecer a un proyecto');
    });

    it('el Markdown de siempre sigue funcionando sin cambios', async () => {
      const { service, prismaObj } = build();
      await service.createDocument(lider(), { assetId: 'a1', title: 'Guía', content: '# Hola' });
      expect(prismaObj.documentVersion.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ kind: 'TEXTO', content: '# Hola' }),
      });
    });

    it('un documento de texto sin contenido responde 400', async () => {
      const { service } = build();
      await expect(
        service.createDocument(lider(), { assetId: 'a1', title: 'Guía' }),
      ).rejects.toThrow('El contenido es obligatorio.');
    });

    it('un archivo solo se carga en un documento de proyecto', async () => {
      const { service } = build();
      await expect(
        service.uploadDocument(lider(), { assetId: 'a1', title: 'X' } as never, PDF),
      ).rejects.toThrow(/proyecto/);
    });
  });

  describe('versiones', () => {
    it('una nueva versión como archivo usa v{n+1} y el documento vigente vuelve a borrador', async () => {
      const { service, prismaObj, storage } = build();
      prismaObj.document.findFirst.mockImplementation(() =>
        Promise.resolve(docRow({ status: 'VIGENTE' })),
      );
      prismaObj.asset.findFirst.mockResolvedValue(assetRow());
      await service.uploadVersion(lider(), 'd1', PDF);
      expect(storage.put.mock.calls[0][0]).toMatch(/^proyectos\/r1\/cierre\/d1\/v2\//);
      expect(prismaObj.documentVersion.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ versionNumber: 2, kind: 'ARCHIVO' }),
      });
      expect(prismaObj.document.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ currentVersionId: 'v1', status: 'BORRADOR' }),
        }),
      );
    });

    it('un documento de requisito no admite una versión de texto', async () => {
      const { service } = build();
      await expect(service.createVersion(lider(), 'd1', { content: 'x' })).rejects.toThrow(
        'se cargan como archivo o enlace',
      );
    });
  });

  describe('lectura', () => {
    it('la descarga devuelve una URL prefirmada con el nombre original', async () => {
      const { service, storage } = build();
      await expect(service.downloadVersion(lider(), 'd1', 'v1')).resolves.toEqual({
        url: 'https://s3.test/x',
        expiresInSeconds: 300,
        fileName: 'Manual tecnico.pdf',
      });
      expect(storage.presignDownload).toHaveBeenCalledWith(
        'proyectos/r1/cierre/d1/v1/x-Manual_tecnico.pdf',
        'Manual tecnico.pdf',
        'application/pdf',
      );
    });

    it('descargar una versión que no es archivo responde 400', async () => {
      const { service, prismaObj } = build();
      prismaObj.documentVersion.findFirst.mockResolvedValue(
        versionRow({ kind: 'ENLACE', fileKey: null, linkUrl: 'https://a.com' }),
      );
      await expect(service.downloadVersion(lider(), 'd1', 'v1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('el contenido Markdown de una versión de archivo responde 400', async () => {
      const { service } = build();
      await expect(service.getVersionContent(lider(), 'd1', 'v1')).rejects.toThrow(
        'no es de texto',
      );
    });

    it('la respuesta del documento expone requirementId y los datos de la versión vigente', async () => {
      const { service } = build();
      const res = await service.get(lider(), 'd1');
      expect(res.requirementId).toBe('req1');
      expect(res.currentVersion).toEqual(
        expect.objectContaining({ kind: 'ARCHIVO', fileName: 'Manual tecnico.pdf', sizeBytes: 1024 }),
      );
    });
  });
});
