import { ForbiddenException } from '@nestjs/common';
import { KnowledgeScopeService } from './knowledge-scope.service';
import type { CurrentActor } from '../auth/current-actor';
import { RoleCode } from '../auth/role-code';

function actor(
  grants: Array<{ roleCode: RoleCode; processId: string }>,
  isJefeArea = false,
): CurrentActor {
  return {
    userId: 'u1',
    isJefeArea,
    isLiderProceso: false,
    isAdmin: false,
    roleCodes: new Set(grants.map((g) => g.roleCode)),
    scopedProcessIds: new Set(grants.map((g) => g.processId)),
    grants,
  } as unknown as CurrentActor;
}

const lider = (processId: string) =>
  actor([{ roleCode: RoleCode.LIDER_PROCESO, processId }]);
const integrante = (processId: string) =>
  actor([{ roleCode: RoleCode.INTEGRANTE, processId }]);

// Dueño p1, visible en p2 y p3.
const asset = (status = 'ACTIVO') => ({
  processId: 'p1',
  status,
  visibilities: [{ processId: 'p2' }, { processId: 'p3' }],
});

describe('KnowledgeScopeService · procesos autorizados', () => {
  const scope = new KnowledgeScopeService();

  it('authorizedProcessIds une dueño y visibilidades sin repetir', () => {
    expect(
      scope
        .authorizedProcessIds({
          processId: 'p1',
          visibilities: [{ processId: 'p2' }, { processId: 'p1' }],
        })
        .sort(),
    ).toEqual(['p1', 'p2']);
    expect(scope.authorizedProcessIds({ processId: 'p1' })).toEqual(['p1']);
  });

  it('líder de un proceso autorizado no dueño escribe y gestiona en un activo ACTIVO', () => {
    expect(() =>
      scope.requireAssetWritable(lider('p2'), asset('ACTIVO'), 'ACTIVO'),
    ).not.toThrow();
    expect(() => scope.requireProcessManager(lider('p3'), asset())).not.toThrow();
  });

  it('el líder del dueño sigue pudiendo', () => {
    expect(() =>
      scope.requireAssetWritable(lider('p1'), asset(), 'ACTIVO'),
    ).not.toThrow();
  });

  it('líder de un proceso no autorizado recibe 403', () => {
    expect(() =>
      scope.requireAssetWritable(lider('p9'), asset('BORRADOR'), 'BORRADOR'),
    ).toThrow(ForbiddenException);
    expect(() => scope.requireProcessManager(lider('p9'), asset())).toThrow(
      ForbiddenException,
    );
  });

  it('integrante autorizado solo propone BORRADOR→BORRADOR', () => {
    expect(() =>
      scope.requireAssetWritable(integrante('p2'), asset('BORRADOR'), 'BORRADOR'),
    ).not.toThrow();
    expect(() =>
      scope.requireAssetWritable(integrante('p2'), asset('ACTIVO'), 'ACTIVO'),
    ).toThrow(ForbiddenException);
    expect(() =>
      scope.requireAssetWritable(integrante('p2'), asset('BORRADOR'), 'ACTIVO'),
    ).toThrow(ForbiddenException);
  });

  it('el integrante nunca gestiona el estado', () => {
    expect(() => scope.requireProcessManager(integrante('p2'), asset())).toThrow(
      ForbiddenException,
    );
  });

  it('el jefe puede todo', () => {
    const jefe = actor([], true);
    expect(() =>
      scope.requireAssetWritable(jefe, asset('ACTIVO'), 'ACTIVO'),
    ).not.toThrow();
    expect(() => scope.requireProcessManager(jefe, asset())).not.toThrow();
  });

  it('usuario con dos grants (integrante en p9, líder en p3 autorizado) puede', () => {
    const dos = actor([
      { roleCode: RoleCode.INTEGRANTE, processId: 'p9' },
      { roleCode: RoleCode.LIDER_PROCESO, processId: 'p3' },
    ]);
    expect(() =>
      scope.requireAssetWritable(dos, asset('ACTIVO'), 'ACTIVO'),
    ).not.toThrow();
    expect(() => scope.requireProcessManager(dos, asset())).not.toThrow();
  });

  it('sin visibilities conserva el comportamiento anterior (solo dueño)', () => {
    const sinVis = { processId: 'p1', status: 'ACTIVO' };
    expect(() =>
      scope.requireAssetWritable(lider('p2'), sinVis, 'ACTIVO'),
    ).toThrow(ForbiddenException);
    expect(() =>
      scope.requireAssetWritable(lider('p1'), sinVis, 'ACTIVO'),
    ).not.toThrow();
  });
});
