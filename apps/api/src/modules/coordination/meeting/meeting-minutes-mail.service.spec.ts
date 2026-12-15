import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CurrentActor } from '../../auth/current-actor';
import { RoleCode } from '../../auth/role-code';
import { MailService } from '../../mail/mail.service';
import { NotificationService } from '../../notification/notification.service';
import { CoordinationScopeService } from '../coordination-scope.service';
import { MeetingMinutesMailService } from './meeting-minutes-mail.service';
import { MeetingService } from './meeting.service';
import { MeetingMinutesPdfService } from './meeting-minutes-pdf.service';
import { renderTemplate } from './minutes-mail';

function actor(role: RoleCode, userId = 'u1'): CurrentActor {
  return {
    userId,
    name: 'X',
    identifier: 'x',
    grants: [{ processId: 'p1', processCode: 'p1', processName: 'p1', roleCode: role, roleName: role }],
    roleCodes: new Set([role]),
    scopedProcessIds: new Set(['p1']),
    isJefeArea: role === RoleCode.JEFE_AREA,
    isLiderProceso: false,
    isAdmin: false,
  } as CurrentActor;
}

const now = new Date('2026-03-10T00:00:00.000Z');
function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'mt1',
    processId: 'p1',
    title: 'Comité <b>semanal</b>',
    state: 'COMPLETADO',
    relatedRequestId: null,
    responsibleUserId: 'resp',
    meetingDate: new Date(Date.UTC(2026, 2, 10)),
    meetingTime: '09:00',
    durationMinutes: 90,
    relatedProjectRequestId: null,
    agenda: 'Temas & riesgos',
    decisions: '<script>alert(1)</script>',
    notes: null,
    externalParticipants: ['Proveedor "X"'],
    minutesSentAt: null,
    minutesSentCount: null,
    createdAt: now,
    updatedAt: now,
    process: { name: 'Coordinación' },
    responsible: { name: 'Responsable' },
    participants: [
      { userId: 'u2', user: { name: 'Dos' } },
      { userId: 'u3', user: { name: 'Tres' } },
      { userId: 'u4', user: { name: 'Cuatro' } },
    ],
    commitments: [
      {
        id: 'c1',
        title: 'Entregar informe',
        state: 'EN_CURSO',
        dueDate: new Date(Date.UTC(2026, 2, 20)),
        assignedUserId: 'u2',
        responsibleUserId: null,
        expectedResult: null,
        result: null,
        blockers: null,
        assigned: { name: 'Dos' },
        responsible: null,
      },
    ],
    ...overrides,
  };
}

const USERS = [
  { id: 'resp', name: 'Responsable', identifier: 'resp@gibo.com', active: true },
  { id: 'u1', name: 'Remitente', identifier: 'uno@gibo.com', active: true },
  { id: 'u2', name: 'Dos', identifier: 'dos@gibo.com', active: true },
  { id: 'u3', name: 'Tres', identifier: 'tres', active: true },
  { id: 'u4', name: 'Cuatro', identifier: 'cuatro@gibo.com', active: false },
];

function build(
  current: ReturnType<typeof row>,
  opts: { enabled?: boolean; fail?: string[]; params?: Array<{ code: string; label: string }> } = {},
) {
  const prismaObj: Record<string, any> = {
    meeting: {
      findFirst: jest.fn().mockResolvedValue(current),
      update: jest.fn().mockResolvedValue(current),
    },
    user: {
      findMany: jest.fn().mockImplementation(({ where }: any) =>
        Promise.resolve(USERS.filter((u) => where.id.in.includes(u.id))),
      ),
    },
    catalogItem: { findMany: jest.fn().mockResolvedValue(opts.params ?? []) },
    grant: { findMany: jest.fn().mockResolvedValue([]) },
    request: { findMany: jest.fn().mockResolvedValue([]) },
  };
  prismaObj.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prismaObj));
  const prisma = prismaObj as unknown as PrismaService;
  const audit = { record: jest.fn() };
  const meetings = new MeetingService(
    prisma,
    audit as unknown as AuditService,
    new CoordinationScopeService(prisma),
    { notify: jest.fn() } as unknown as NotificationService,
  );
  const fail = new Set(opts.fail ?? []);
  const mail = {
    isEnabled: jest.fn().mockResolvedValue(opts.enabled ?? true),
    sendMeetingMinutes: jest.fn().mockImplementation(({ to }: { to: string }) =>
      fail.has(to) ? Promise.reject(new Error('SMTP 550')) : Promise.resolve(),
    ),
  };
  const service = new MeetingMinutesMailService(
    prisma,
    audit as unknown as AuditService,
    meetings,
    mail as unknown as MailService,
    new MeetingMinutesPdfService(prisma, meetings),
  );
  return { service, prismaObj, audit, mail };
}

describe('MeetingMinutesMailService', () => {
  const previousUrl = process.env.APP_WEB_URL;
  beforeEach(() => {
    process.env.APP_WEB_URL = 'https://gibo.example/';
  });
  afterEach(() => {
    if (previousUrl === undefined) delete process.env.APP_WEB_URL;
    else process.env.APP_WEB_URL = previousUrl;
  });

  it('un participante que no edita el acta no puede enviarla (403)', async () => {
    const { service, mail } = build(row());
    await expect(service.send(actor(RoleCode.INTEGRANTE, 'u2'), 'mt1', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.preview(actor(RoleCode.INTEGRANTE, 'u2'), 'mt1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(mail.sendMeetingMinutes).not.toHaveBeenCalled();
  });

  it('con el acta abierta responde 409', async () => {
    const { service, mail } = build(row({ state: 'BORRADOR' }));
    await expect(service.send(actor(RoleCode.INTEGRANTE, 'resp'), 'mt1', {})).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(mail.sendMeetingMinutes).not.toHaveBeenCalled();
  });

  it('con el correo deshabilitado no envía (409) y la vista previa lo informa', async () => {
    const { service, mail, audit } = build(row(), { enabled: false });
    const preview = await service.preview(actor(RoleCode.LIDER_PROCESO), 'mt1');
    expect(preview.enabled).toBe(false);
    await expect(service.send(actor(RoleCode.LIDER_PROCESO), 'mt1', {})).rejects.toThrow(
      'El envío de correos no está configurado; pídelo al administrador.',
    );
    expect(mail.sendMeetingMinutes).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('marca por defecto a participantes activos, responsable y remitente; omite inactivos y sin correo', async () => {
    const { service } = build(row());
    const preview = await service.preview(actor(RoleCode.LIDER_PROCESO, 'u1'), 'mt1');
    expect(preview.recipients.map((r) => r.email).sort()).toEqual(
      ['dos@gibo.com', 'resp@gibo.com', 'uno@gibo.com'].sort(),
    );
    expect(preview.skipped).toEqual(
      expect.arrayContaining([
        { name: 'Cuatro', reason: 'Usuario inactivo.' },
        { name: 'Tres', reason: 'Su identificador no es un correo válido.' },
      ]),
    );
    expect(preview.subject).toBe('Acta: Comité <b>semanal</b> (10/03/2026)');
  });

  it('envía uno por destinatario, informa fallos parciales, guarda el último envío y audita', async () => {
    const { service, mail, prismaObj, audit } = build(row(), { fail: ['dos@gibo.com'] });
    const res = await service.send(actor(RoleCode.LIDER_PROCESO, 'u1'), 'mt1', {
      externalEmails: ['externo@otra.com', 'EXTERNO@otra.com'],
    });
    expect(mail.sendMeetingMinutes).toHaveBeenCalledTimes(4);
    expect(res.sent).toBe(3);
    expect(res.failed).toEqual([{ email: 'dos@gibo.com', reason: 'No se pudo entregar el correo.' }]);
    expect(res.skipped).toHaveLength(2);
    expect(prismaObj.meeting.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ minutesSentCount: 3 }) }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      prismaObj,
      expect.objectContaining({
        actorUserId: 'u1',
        objectType: 'MEETING',
        objectId: 'mt1',
        after: expect.objectContaining({ event: 'MINUTES_EMAILED', minutesSentCount: 3, recipientsFailed: 1 }),
      }),
    );
  });

  it('si todos fallan no guarda envío ni audita', async () => {
    const { service, prismaObj, audit } = build(row(), {
      fail: ['dos@gibo.com', 'resp@gibo.com', 'uno@gibo.com'],
    });
    const res = await service.send(actor(RoleCode.LIDER_PROCESO, 'u1'), 'mt1', {});
    expect(res.sent).toBe(0);
    expect(res.sentAt).toBeNull();
    expect(prismaObj.meeting.update).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('rechaza correos externos inválidos, destinatarios no candidatos y más del máximo (400)', async () => {
    const { service, mail } = build(row(), {
      params: [{ code: 'MAX_RECIPIENTS', label: '3' }],
    });
    const lider = actor(RoleCode.LIDER_PROCESO, 'u1');
    await expect(service.send(lider, 'mt1', { externalEmails: ['no-es-correo'] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.send(lider, 'mt1', { recipientUserIds: ['u4'] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.send(lider, 'mt1', { externalEmails: ['a@b.com'] })).rejects.toThrow(
      'como máximo 3 destinatarios',
    );
    await expect(
      service.send(lider, 'mt1', { recipientUserIds: [], externalEmails: [] }),
    ).rejects.toThrow('Elige al menos un destinatario.');
    expect(mail.sendMeetingMinutes).not.toHaveBeenCalled();
  });

  it('el cuerpo HTML escapa los valores y enlaza al acta; el asunto sale de Maestras', async () => {
    const { service, mail } = build(row(), {
      params: [{ code: 'SUBJECT_TEMPLATE', label: 'Minuta {proceso}: {título}' }],
    });
    await service.send(actor(RoleCode.JEFE_AREA, 'u1'), 'mt1', { recipientUserIds: ['u1'] });
    const payload = mail.sendMeetingMinutes.mock.calls[0][0];
    expect(payload.subject).toBe('Minuta Coordinación: Comité <b>semanal</b>');
    expect(payload.html).not.toContain('<script>');
    expect(payload.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(payload.html).toContain('Comité &lt;b&gt;semanal&lt;/b&gt;');
    expect(payload.html).toContain('Entregar informe');
    expect(payload.html).toContain('20/03/2026');
    expect(payload.html).toContain('1 h 30 min');
    expect(payload.html).not.toContain('No registrada');
    expect(payload.html).toContain('https://gibo.example/seguimiento/reuniones?meetingId=mt1');
  });

  it('adjunta el acta en PDF y el logo por CID, con la sección personal solo para quien tiene compromisos', async () => {
    const { service, mail } = build(row());
    await service.send(actor(RoleCode.LIDER_PROCESO, 'u1'), 'mt1', {
      externalEmails: ['externo@otra.com'],
    });
    const byTo = new Map<string, any>(
      mail.sendMeetingMinutes.mock.calls.map(([p]: [any]) => [p.to, p]),
    );
    const dos = byTo.get('dos@gibo.com');
    expect(dos.html).toContain('Tus compromisos');
    expect(dos.html).toContain('Hola, Dos.');
    expect(byTo.get('resp@gibo.com').html).not.toContain('Tus compromisos');
    expect(byTo.get('externo@otra.com').html).not.toContain('Tus compromisos');
    expect(byTo.get('externo@otra.com').html).toContain('Hola.');
    const [pdf, logo] = dos.attachments;
    expect(pdf).toMatchObject({
      filename: 'Acta_comite-b-semanal-b_2026-03-10.pdf',
      contentType: 'application/pdf',
      contentDisposition: 'attachment',
    });
    expect(pdf.content.subarray(0, 5).toString()).toBe('%PDF-');
    expect(logo).toMatchObject({ cid: 'gibo-logo', contentDisposition: 'inline', contentType: 'image/png' });
    expect(dos.html).toContain('cid:gibo-logo');
    expect(dos.html).toContain(pdf.filename);
  });
});
