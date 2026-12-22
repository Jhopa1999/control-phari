import { ConflictException, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { RequestState } from './request-state';
import {
  PriorityCriteria,
  RequestStateService,
} from './request-state.service';
import { withReferenceLookups } from '../../testing/reference-lookups';

function createPrismaMock() {
  const prisma = {
    request: { findFirst: jest.fn() },
    triage: { findFirst: jest.fn() },
    priorityEvaluation: { findFirst: jest.fn() },
    catalogItem: { findFirst: jest.fn() },
  };
  return prisma as unknown as PrismaService & typeof prisma;
}

function criteria(value: number): PriorityCriteria {
  return {
    impact: value,
    alignment: value,
    riskControl: value,
    urgency: value,
    scope: value,
    dataAvailability: value,
    feasibility: value,
    reuse: value,
  };
}

describe('RequestStateService', () => {
  let service: RequestStateService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    prisma = createPrismaMock();
    service = new RequestStateService(withReferenceLookups(prisma));
  });

  describe('computeScore (design §1.4)', () => {
    it('todos los criterios en 5 -> 100', () => {
      expect(service.computeScore(criteria(5))).toBe(100);
    });

    it('todos los criterios en 1 -> 20', () => {
      expect(service.computeScore(criteria(1))).toBe(20);
    });

    it('aplica pesos y redondea con Math.round', () => {
      // impact=3 => 25*0.6=15; resto en 1 (peso 75) => 75*0.2=15; total 30.
      const mixed: PriorityCriteria = { ...criteria(1), impact: 3 };
      expect(service.computeScore(mixed)).toBe(30);
    });

    it('redondea medias fracciones hacia arriba (Math.round)', () => {
      // reuse=4 => 5*0.8=4; resto en 1 (peso 95) => 95*0.2=19; total 23.
      const mixed: PriorityCriteria = { ...criteria(1), reuse: 4 };
      expect(service.computeScore(mixed)).toBe(23);
      // Un caso con fraccion .5: urgency=2 (10*0.4=4), impact=2 (25*0.4=10),
      // resto 1 (peso 65 => 13) => 27.
      const half: PriorityCriteria = { ...criteria(1), urgency: 2, impact: 2 };
      expect(service.computeScore(half)).toBe(27);
    });
  });

  describe('priorityBand (design §1.1 cortes 80/65/45)', () => {
    it('>=80 -> P1', () => {
      expect(service.priorityBand(80)).toBe('P1');
      expect(service.priorityBand(100)).toBe('P1');
    });
    it('>=65 -> P2', () => {
      expect(service.priorityBand(65)).toBe('P2');
      expect(service.priorityBand(79)).toBe('P2');
    });
    it('>=45 -> P3 (nuevo corte inferior: 45-49 pasa de "Baja" a P3)', () => {
      expect(service.priorityBand(45)).toBe('P3');
      expect(service.priorityBand(49)).toBe('P3');
      expect(service.priorityBand(64)).toBe('P3');
    });
    it('<45 -> P4', () => {
      expect(service.priorityBand(44)).toBe('P4');
      expect(service.priorityBand(20)).toBe('P4');
    });
  });

  describe('priorityLabel (design §1.1 cortes 80/65/45)', () => {
    it('>=80 -> glosa P1', () => {
      expect(service.priorityLabel(80)).toBe(
        'P1 · Primera consideración para compromiso',
      );
      expect(service.priorityLabel(100)).toBe(
        'P1 · Primera consideración para compromiso',
      );
    });
    it('>=65 -> glosa P2', () => {
      expect(service.priorityLabel(65)).toBe(
        'P2 · Programación en el horizonte cercano',
      );
      expect(service.priorityLabel(79)).toBe(
        'P2 · Programación en el horizonte cercano',
      );
    });
    it('>=45 -> glosa P3 (el caso 45-49 ya no es "Baja")', () => {
      expect(service.priorityLabel(45)).toBe(
        'P3 · Planificación ordinaria según capacidad',
      );
      expect(service.priorityLabel(49)).toBe(
        'P3 · Planificación ordinaria según capacidad',
      );
      expect(service.priorityLabel(64)).toBe(
        'P3 · Planificación ordinaria según capacidad',
      );
    });
    it('<45 -> glosa P4', () => {
      expect(service.priorityLabel(44)).toBe(
        'P4 · Reserva de demanda, reformulación o cierre motivado',
      );
      expect(service.priorityLabel(20)).toBe(
        'P4 · Reserva de demanda, reformulación o cierre motivado',
      );
    });
  });

  describe('assertTransition (design §1.3)', () => {
    it('admite transiciones implementadas', () => {
      expect(
        service.assertTransition(RequestState.REGISTRADA, RequestState.EN_TRIAGE),
      ).toBe(RequestState.EN_TRIAGE);
      expect(
        service.assertTransition(
          RequestState.BACKLOG_PRIORIZADO,
          RequestState.COMPROMETIDA,
        ),
      ).toBe(RequestState.COMPROMETIDA);
      expect(
        service.assertTransition(
          RequestState.BACKLOG_PRIORIZADO,
          RequestState.EN_TRIAGE,
        ),
      ).toBe(RequestState.EN_TRIAGE);
    });

    it('admite las 2 aristas nuevas de Fase 3 (design §1.5)', () => {
      expect(
        service.assertTransition(
          RequestState.COMPROMETIDA,
          RequestState.EN_PLANIFICACION,
        ),
      ).toBe(RequestState.EN_PLANIFICACION);
      expect(
        service.assertTransition(
          RequestState.EN_PLANIFICACION,
          RequestState.EN_EJECUCION,
        ),
      ).toBe(RequestState.EN_EJECUCION);
    });

    it('D3: DEVUELTA -> REGISTRADA es la unica salida de una solicitud devuelta', () => {
      expect(
        service.assertTransition(RequestState.DEVUELTA, RequestState.REGISTRADA),
      ).toBe(RequestState.REGISTRADA);
      for (const to of [
        RequestState.BACKLOG_PRIORIZADO,
        RequestState.COMPROMETIDA,
        RequestState.RECHAZADA,
      ]) {
        expect(() => service.assertTransition(RequestState.DEVUELTA, to)).toThrow(
          ConflictException,
        );
      }
    });

    it('transicion no implementada -> ConflictException', () => {
      expect(() =>
        service.assertTransition(
          RequestState.COMPROMETIDA,
          RequestState.BACKLOG_PRIORIZADO,
        ),
      ).toThrow(ConflictException);
      // DEVUELTA solo sale hacia REGISTRADA (reenvio); nunca directo a EN_TRIAGE.
      expect(() =>
        service.assertTransition(RequestState.DEVUELTA, RequestState.EN_TRIAGE),
      ).toThrow(ConflictException);
    });

    it('estado origen no tipado -> error interno', () => {
      expect(() =>
        service.assertTransition('NO_EXISTE', RequestState.EN_TRIAGE),
      ).toThrow(InternalServerErrorException);
    });
  });

  describe('assertCatalogCode (design §2.4)', () => {
    it('no valida si el code es undefined', async () => {
      await expect(
        service.assertCatalogCode('TRIAGE_ROUTE', undefined),
      ).resolves.toBeUndefined();
      expect(prisma.catalogItem.findFirst).not.toHaveBeenCalled();
    });

    it('code activo existente pasa', async () => {
      prisma.catalogItem.findFirst.mockResolvedValue({ id: 'c1' });
      await expect(
        service.assertCatalogCode('TRIAGE_ROUTE', 'BI'),
      ).resolves.toBeUndefined();
      expect(prisma.catalogItem.findFirst.mock.calls[0][0].where).toEqual({
        catalog: 'TRIAGE_ROUTE',
        code: 'BI',
        active: true,
      });
    });

    it('code inexistente/inactivo -> 400', async () => {
      prisma.catalogItem.findFirst.mockResolvedValue(null);
      await expect(
        service.assertCatalogCode('TRIAGE_ROUTE', 'ZZZ'),
      ).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('currentTriage / currentPriorityEvaluation', () => {
    it('triage vigente se lee por decidedAt desc', async () => {
      prisma.triage.findFirst.mockResolvedValue({ id: 't1', decision: 'CONTINUAR' });
      const t = await service.currentTriage('r1');
      expect(t?.decision).toBe('CONTINUAR');
      expect(prisma.triage.findFirst.mock.calls[0][0]).toMatchObject({
        where: { requestId: 'r1' },
        orderBy: { decidedAt: 'desc' },
      });
    });

    it('evaluacion vigente se lee por evaluatedAt desc', async () => {
      prisma.priorityEvaluation.findFirst.mockResolvedValue({ id: 'e1', score: 80 });
      const e = await service.currentPriorityEvaluation('r1');
      expect(e?.score).toBe(80);
      expect(prisma.priorityEvaluation.findFirst.mock.calls[0][0]).toMatchObject({
        where: { requestId: 'r1' },
        orderBy: { evaluatedAt: 'desc' },
      });
    });
  });

  describe('requesterHasEmail (BL-099)', () => {
    const base = {
      id: 'r1', code: 'PRY-0001', title: 'T', registeredAt: new Date(), requesterArea: null,
      requesterName: 'Marta', functionalOwner: null, targetDate: null, referenceUrl: null,
      expectedResult: null, mainProcessId: null, assetId: null, operationalState: 'REGISTRADA',
      participants: [],
    };
    it('indica si el solicitante del maestro tiene correo sin exponerlo', async () => {
      const p = prisma as unknown as Record<string, Record<string, jest.Mock>>;
      p.triage.findMany = jest.fn().mockResolvedValue([]);
      p.priorityEvaluation.findMany = jest.fn().mockResolvedValue([]);
      (prisma as unknown as { requester: { findMany: jest.Mock } }).requester.findMany = jest
        .fn()
        .mockResolvedValue([{ id: 'q1' }]);
      const out = await service.buildResponses([
        { ...base, id: 'r1', requesterId: 'q1' },
        { ...base, id: 'r2', requesterId: 'q2' },
        { ...base, id: 'r3', requesterId: null },
      ] as never);
      expect(out.map((r) => r.requesterHasEmail)).toEqual([true, false, false]);
      expect(JSON.stringify(out)).not.toMatch(/@/);
      const call = (prisma as unknown as { requester: { findMany: jest.Mock } }).requester.findMany.mock.calls[0][0];
      expect(call.where).toEqual({ id: { in: ['q1', 'q2'] }, email: { not: null } });
    });
  });
});