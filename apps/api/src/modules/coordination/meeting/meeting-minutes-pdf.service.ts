import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { CurrentActor } from '../../auth/current-actor';
import { dateToString } from '../date';
import { appTimeZone, localToday } from '../local-day';
import { loadRelatedRequests, relatedRequestIdOf } from '../related-request';
import { MeetingService, type MeetingWithRelations } from './meeting.service';
import { minutesFileName, isMinutesClosed } from './minutes';
import type { MinutesMailData } from './minutes-mail';
import { buildMinutesPdf } from './minutes-pdf';

export interface MinutesPdfFile {
  fileName: string;
  content: Buffer;
}

/**
 * Datos y PDF del acta. Los usa la descarga (`GET /meetings/:id/minutes.pdf`, con
 * el mismo alcance de lectura del acta) y el envío por correo, que adjunta el
 * mismo documento.
 */
@Injectable()
export class MeetingMinutesPdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly meetings: MeetingService,
  ) {}

  /** Datos del acta para el correo y el PDF. */
  async buildData(actor: CurrentActor, row: MeetingWithRelations): Promise<MinutesMailData> {
    const related = await loadRelatedRequests(this.prisma, actor, [row]);
    const requestId = relatedRequestIdOf(row);
    const base = (process.env.APP_WEB_URL ?? '').trim().replace(/\/+$/, '');
    const date = dateToString(row.meetingDate);
    return {
      requestCode: (requestId ? related.get(requestId)?.code : null) ?? null,
      title: row.title,
      date,
      time: row.meetingTime,
      durationMinutes: row.durationMinutes,
      processName: row.process.name,
      responsibleName: row.responsible?.name ?? null,
      participants: row.participants.map((p) => p.user.name).sort((a, b) => a.localeCompare(b, 'es')),
      externalParticipants: row.externalParticipants,
      agenda: row.agenda,
      decisions: row.decisions,
      notes: row.notes,
      closed: isMinutesClosed(row.state),
      commitments: row.commitments.map((c) => ({
        title: c.title,
        assignedUserId: c.assignedUserId,
        assignedName: c.assigned?.name ?? null,
        dueDate: dateToString(c.dueDate),
        state: c.state,
      })),
      link: base ? `${base}/seguimiento/reuniones?meetingId=${encodeURIComponent(row.id)}` : null,
      today: dateToString(localToday()),
      generatedAt: new Date(),
      timeZone: appTimeZone(),
      senderName: actor.name,
      fileName: minutesFileName(row.title, date),
    };
  }

  /** PDF del acta de una reunión en alcance (abierta o cerrada). 404 fuera de alcance. */
  async pdfFor(actor: CurrentActor, id: string): Promise<MinutesPdfFile> {
    const row = await this.meetings.requireInScope(actor, id);
    const data = await this.buildData(actor, row);
    return { fileName: data.fileName, content: await buildMinutesPdf(data) };
  }
}
