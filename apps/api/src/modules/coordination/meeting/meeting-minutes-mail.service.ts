import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import type { MailAttachment } from '../../mail/mail.types';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CurrentActor } from '../../auth/current-actor';
import { MailService } from '../../mail/mail.service';
import { dateToString } from '../date';
import {
  MinutesMailPreviewDto,
  MinutesMailRecipientDto,
  MinutesMailSkippedDto,
  SendMinutesDto,
  SendMinutesResultDto,
} from './dto/send-minutes.dto';
import { MeetingService, type MeetingWithRelations } from './meeting.service';
import { isMinutesClosed } from './minutes';
import {
  MEETING_MAIL_DEFAULTS,
  MEETING_MAIL_PARAM_CATALOG,
  MEETING_MAIL_PARAM_CODES,
  MINUTES_LOGO_CID,
  buildMinutesHtml,
  buildMinutesText,
  formatDay,
  isValidEmail,
  normalizeEmail,
  parseMaxRecipients,
  renderTemplate,
} from './minutes-mail';
import { MeetingMinutesPdfService } from './meeting-minutes-pdf.service';
import { logoPng } from './minutes-assets';
import { buildMinutesPdf } from './minutes-pdf';

interface MailParams {
  subjectTemplate: string;
  intro: string;
  footer: string;
  maxRecipients: number;
}

interface Candidates {
  recipients: MinutesMailRecipientDto[];
  skipped: MinutesMailSkippedDto[];
}

const NOT_CONFIGURED_MESSAGE =
  'El envío de correos no está configurado; pídelo al administrador.';

/**
 * Envío del acta cerrada por correo a sus participantes. Solo quien puede editar
 * el acta (responsable, líder del proceso o jefe de área). Un correo por
 * destinatario, fuera de transacciones; solo se registra el AuditEvent y el
 * último envío cuando al menos un correo salió.
 */
@Injectable()
export class MeetingMinutesMailService {
  private readonly logger = new Logger(MeetingMinutesMailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly meetings: MeetingService,
    private readonly mail: MailService,
    private readonly pdf: MeetingMinutesPdfService,
  ) {}

  /** Alcance, permiso de edición y acta cerrada. */
  private async requireSendable(actor: CurrentActor, id: string): Promise<MeetingWithRelations> {
    const row = await this.meetings.requireInScope(actor, id);
    if (!this.meetings.canEditMinutes(actor, row)) {
      throw new ForbiddenException(
        'Solo el responsable de la reunión, el líder del proceso o el jefe de área pueden enviar el acta por correo.',
      );
    }
    if (!isMinutesClosed(row.state)) {
      throw new ConflictException('Cierra el acta antes de enviarla por correo.');
    }
    return row;
  }

  private async params(): Promise<MailParams> {
    let rows: Array<{ code: string; label: string }> = [];
    try {
      rows = await this.prisma.catalogItem.findMany({
        where: {
          catalog: MEETING_MAIL_PARAM_CATALOG,
          active: true,
          code: { in: Object.values(MEETING_MAIL_PARAM_CODES) },
        },
        select: { code: true, label: true },
      });
    } catch {
      // Sin acceso a la maestra se usan los valores por defecto.
    }
    const byCode = new Map(rows.map((r) => [r.code, r.label.trim()]));
    const text = (code: string, fallback: string): string => byCode.get(code) || fallback;
    return {
      subjectTemplate: text(
        MEETING_MAIL_PARAM_CODES.subjectTemplate,
        MEETING_MAIL_DEFAULTS.subjectTemplate,
      ),
      intro: text(MEETING_MAIL_PARAM_CODES.intro, MEETING_MAIL_DEFAULTS.intro),
      footer: text(MEETING_MAIL_PARAM_CODES.footer, MEETING_MAIL_DEFAULTS.footer),
      maxRecipients: parseMaxRecipients(byCode.get(MEETING_MAIL_PARAM_CODES.maxRecipients)),
    };
  }

  private subjectOf(row: MeetingWithRelations, params: MailParams): string {
    return renderTemplate(params.subjectTemplate, {
      title: row.title,
      date: formatDay(dateToString(row.meetingDate)),
      process: row.process.name,
    });
  }

  /** Candidatos: participantes, responsable y quien envía; con los omitidos y su motivo. */
  private async candidates(actor: CurrentActor, row: MeetingWithRelations): Promise<Candidates> {
    const roles = new Map<string, Set<string>>();
    const addRole = (userId: string | null, role: string): void => {
      if (!userId) return;
      const set = roles.get(userId) ?? new Set<string>();
      set.add(role);
      roles.set(userId, set);
    };
    for (const p of row.participants) addRole(p.userId, 'PARTICIPANTE');
    addRole(row.responsibleUserId, 'RESPONSABLE');
    addRole(actor.userId, 'REMITENTE');

    const users = await this.prisma.user.findMany({
      where: { id: { in: [...roles.keys()] } },
      select: { id: true, name: true, identifier: true, active: true },
    });
    users.sort((a, b) => a.name.localeCompare(b.name, 'es'));

    const recipients: MinutesMailRecipientDto[] = [];
    const skipped: MinutesMailSkippedDto[] = [];
    const seen = new Set<string>();
    for (const user of users) {
      if (!user.active) {
        skipped.push({ name: user.name, reason: 'Usuario inactivo.' });
      } else if (!isValidEmail(user.identifier)) {
        skipped.push({ name: user.name, reason: 'Su identificador no es un correo válido.' });
      } else if (seen.has(normalizeEmail(user.identifier))) {
        skipped.push({ name: user.name, reason: 'Su correo ya está en la lista.' });
      } else {
        seen.add(normalizeEmail(user.identifier));
        recipients.push({
          userId: user.id,
          name: user.name,
          email: user.identifier.trim(),
          roles: [...(roles.get(user.id) ?? [])],
        });
      }
    }
    return { recipients, skipped };
  }

  /** Estado del correo, asunto, destinatarios por defecto y omitidos. */
  async preview(actor: CurrentActor, id: string): Promise<MinutesMailPreviewDto> {
    const row = await this.requireSendable(actor, id);
    const [params, candidates, enabled] = await Promise.all([
      this.params(),
      this.candidates(actor, row),
      this.mail.isEnabled(),
    ]);
    return {
      enabled,
      subject: this.subjectOf(row, params),
      recipients: candidates.recipients,
      skipped: candidates.skipped,
      maxRecipients: params.maxRecipients,
      lastSentAt: row.minutesSentAt,
      lastSentCount: row.minutesSentCount,
    };
  }

  async send(actor: CurrentActor, id: string, dto: SendMinutesDto): Promise<SendMinutesResultDto> {
    const row = await this.requireSendable(actor, id);
    if (!(await this.mail.isEnabled())) {
      throw new ConflictException(NOT_CONFIGURED_MESSAGE);
    }
    const params = await this.params();
    const candidates = await this.candidates(actor, row);

    let chosen = candidates.recipients;
    if (dto.recipientUserIds !== undefined) {
      const wanted = new Set(dto.recipientUserIds);
      const known = new Set(candidates.recipients.map((r) => r.userId));
      if ([...wanted].some((userId) => !known.has(userId))) {
        throw new BadRequestException(
          'Hay destinatarios que no son participantes, responsable ni remitente del acta, o que no se pueden enviar.',
        );
      }
      chosen = candidates.recipients.filter((r) => wanted.has(r.userId));
    }

    const targets: Array<{ email: string; name: string | null; userId: string | null }> = chosen.map(
      (r) => ({ email: r.email, name: r.name, userId: r.userId }),
    );
    const seen = new Set(targets.map((t) => normalizeEmail(t.email)));
    const invalid: string[] = [];
    for (const raw of dto.externalEmails ?? []) {
      const email = raw.trim();
      if (!isValidEmail(email)) {
        invalid.push(email);
      } else if (!seen.has(normalizeEmail(email))) {
        seen.add(normalizeEmail(email));
        targets.push({ email, name: null, userId: null });
      }
    }
    if (invalid.length > 0) {
      throw new BadRequestException(`Estos correos no son válidos: ${invalid.join(', ')}.`);
    }
    if (targets.length === 0) {
      throw new BadRequestException('Elige al menos un destinatario.');
    }
    if (targets.length > params.maxRecipients) {
      throw new BadRequestException(
        `Un envío admite como máximo ${params.maxRecipients} destinatarios.`,
      );
    }

    const data = await this.pdf.buildData(actor, row);
    const subject = this.subjectOf(row, params);
    // El PDF se genera una sola vez por envío y va igual a todos.
    let attachments: MailAttachment[];
    try {
      const pdfContent = await buildMinutesPdf(data);
      attachments = [
        {
          filename: data.fileName,
          content: pdfContent,
          contentType: 'application/pdf',
          contentDisposition: 'attachment',
        },
        {
          filename: 'gibo-logo.png',
          content: logoPng(),
          contentType: 'image/png',
          contentDisposition: 'inline',
          cid: MINUTES_LOGO_CID,
        },
      ];
    } catch (error) {
      this.logger.error(
        `No se pudo generar el PDF del acta ${row.id}: ${error instanceof Error ? error.message : 'error'}`,
      );
      throw new InternalServerErrorException('No se pudo generar el PDF del acta.');
    }

    let sent = 0;
    const failed: SendMinutesResultDto['failed'] = [];
    for (const target of targets) {
      const options = {
        intro: params.intro,
        footer: params.footer,
        recipient: { userId: target.userId, name: target.name },
      };
      const html = buildMinutesHtml(data, options);
      const text = buildMinutesText(data, options);
      try {
        await this.mail.sendMeetingMinutes({ to: target.email, subject, html, text, attachments });
        sent += 1;
      } catch (error) {
        this.logger.warn(
          `No se pudo enviar el acta ${row.id} a ${target.email}: ${error instanceof Error ? error.message : 'error'}`,
        );
        failed.push({ email: target.email, reason: 'No se pudo entregar el correo.' });
      }
    }

    let sentAt: Date | null = null;
    if (sent > 0) {
      sentAt = new Date();
      await this.prisma.$transaction(async (tx) => {
        await tx.meeting.update({
          where: { id: row.id },
          data: { minutesSentAt: sentAt, minutesSentCount: sent },
        });
        await this.audit.record(tx, {
          actorUserId: actor.userId,
          action: 'UPDATE',
          objectType: 'MEETING',
          objectId: row.id,
          scopeProcessId: row.processId,
          before: {
            minutesSentAt: row.minutesSentAt?.toISOString() ?? null,
            minutesSentCount: row.minutesSentCount,
          },
          after: {
            event: 'MINUTES_EMAILED',
            minutesSentAt: sentAt?.toISOString() ?? null,
            minutesSentCount: sent,
            recipientsRequested: targets.length,
            recipientsFailed: failed.length,
            sentByUserId: actor.userId,
          },
        });
      });
    }
    return { sent, failed, skipped: candidates.skipped, sentAt };
  }
}
