/**
 * Piezas puras del envío del acta por correo: validación de correos, asunto,
 * introducción y cuerpo HTML/texto del acta. Todo valor que viene de la base de
 * datos se escapa antes de entrar al HTML.
 */

export const MEETING_MAIL_PARAM_CATALOG = 'MEETING_MAIL_PARAM';
export const MEETING_MAIL_PARAM_CODES = {
  subjectTemplate: 'SUBJECT_TEMPLATE',
  intro: 'INTRO',
  maxRecipients: 'MAX_RECIPIENTS',
} as const;

/** Valores por defecto si el parámetro falta en Maestras. */
export const MEETING_MAIL_DEFAULTS = {
  subjectTemplate: 'Acta: {título} ({fecha})',
  intro: 'Te compartimos el acta de la reunión.',
  maxRecipients: 50,
} as const;

/** Tope superior del parámetro MAX_RECIPIENTS. */
const MAX_RECIPIENTS_CEILING = 200;

const EMAIL_PATTERN = /^[^\s@<>"',;()[\]\\]+@[^\s@<>"',;()[\]\\]+\.[^\s@<>"',;()[\]\\]+$/;

export function isValidEmail(value: string): boolean {
  const text = value.trim();
  return text.length <= 254 && EMAIL_PATTERN.test(text);
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Entero de 1 al tope; si falta o no es válido, el valor por defecto. */
export function parseMaxRecipients(raw: string | undefined): number {
  if (raw === undefined) return MEETING_MAIL_DEFAULTS.maxRecipients;
  const text = raw.trim();
  if (!/^\d{1,3}$/.test(text)) return MEETING_MAIL_DEFAULTS.maxRecipients;
  const value = Number(text);
  return value >= 1 && value <= MAX_RECIPIENTS_CEILING
    ? value
    : MEETING_MAIL_DEFAULTS.maxRecipients;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Convierte YYYY-MM-DD en dd/mm/aaaa. */
export function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

/** Sustituye {título}, {fecha} y {proceso}; quita saltos de línea (cabecera del correo). */
export function renderTemplate(
  template: string,
  vars: { title: string; date: string; process: string },
): string {
  return template
    .replace(/\{título\}/gi, vars.title)
    .replace(/\{fecha\}/gi, vars.date)
    .replace(/\{proceso\}/gi, vars.process)
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

export interface MinutesMailCommitment {
  title: string;
  assignedName: string | null;
  dueDate: string;
}

export interface MinutesMailData {
  requestCode: string | null;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  time: string | null;
  durationMinutes: number | null;
  processName: string;
  responsibleName: string | null;
  participants: string[];
  externalParticipants: string[];
  agenda: string | null;
  decisions: string | null;
  commitments: MinutesMailCommitment[];
  /** Enlace al acta en el portal; null si APP_WEB_URL no está definida. */
  link: string | null;
}

function durationLabel(minutes: number | null): string | null {
  if (minutes === null) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function multiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

export function buildMinutesHtml(data: MinutesMailData, intro: string): string {
  const heading = data.requestCode ? `${data.requestCode} · ${data.title}` : data.title;
  const rows: Array<[string, string]> = [
    ['Fecha', formatDay(data.date)],
    ['Hora', data.time ?? 'No registrada'],
    ['Duración', durationLabel(data.durationMinutes) ?? 'No registrada'],
    ['Proceso', data.processName],
    ['Responsable', data.responsibleName ?? 'Sin responsable'],
  ];
  const parts: string[] = [
    '<div style="font-family: Arial, Helvetica, sans-serif; color: #1f2937; line-height: 1.5; max-width: 640px;">',
    `  <p>${multiline(intro)}</p>`,
    `  <h2 style="margin: 16px 0 8px; font-size: 18px;">${escapeHtml(heading)}</h2>`,
    '  <table style="border-collapse: collapse; font-size: 14px;">',
    ...rows.map(
      ([label, value]) =>
        `    <tr><td style="padding: 2px 12px 2px 0; color: #6b7280;">${label}</td><td style="padding: 2px 0;">${escapeHtml(value)}</td></tr>`,
    ),
    '  </table>',
  ];
  const section = (titleText: string, body: string): void => {
    parts.push(
      `  <h3 style="margin: 16px 0 4px; font-size: 15px;">${titleText}</h3>`,
      `  ${body}`,
    );
  };
  const list = (items: string[]): string =>
    `<ul style="margin: 0; padding-left: 20px;">${items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`;
  section('Participantes', data.participants.length ? list(data.participants) : '<p style="margin: 0;">Sin participantes registrados.</p>');
  if (data.externalParticipants.length) {
    section('Participantes externos', list(data.externalParticipants));
  }
  if (data.agenda?.trim()) section('Agenda', `<p style="margin: 0;">${multiline(data.agenda)}</p>`);
  if (data.decisions?.trim()) section('Decisiones', `<p style="margin: 0;">${multiline(data.decisions)}</p>`);
  if (data.commitments.length) {
    section(
      'Compromisos',
      list(
        data.commitments.map(
          (c) =>
            `${c.title} — ${c.assignedName ?? 'Sin asignar'}, vence el ${formatDay(c.dueDate)}`,
        ),
      ),
    );
  }
  if (data.link) {
    parts.push(
      `  <p style="margin-top: 20px;"><a href="${escapeHtml(data.link)}" style="display: inline-block; padding: 10px 16px; background-color: #1d4ed8; color: #ffffff; text-decoration: none; border-radius: 6px;">Ver el acta en el portal</a></p>`,
    );
  }
  parts.push('</div>');
  return parts.join('\n');
}

export function buildMinutesText(data: MinutesMailData, intro: string): string {
  const lines: string[] = [
    intro,
    '',
    data.requestCode ? `${data.requestCode} · ${data.title}` : data.title,
    `Fecha: ${formatDay(data.date)}`,
    `Hora: ${data.time ?? 'No registrada'}`,
    `Duración: ${durationLabel(data.durationMinutes) ?? 'No registrada'}`,
    `Proceso: ${data.processName}`,
    `Responsable: ${data.responsibleName ?? 'Sin responsable'}`,
    '',
    `Participantes: ${data.participants.join(', ') || 'Sin participantes registrados'}`,
  ];
  if (data.externalParticipants.length) {
    lines.push(`Participantes externos: ${data.externalParticipants.join(', ')}`);
  }
  if (data.agenda?.trim()) lines.push('', 'Agenda:', data.agenda);
  if (data.decisions?.trim()) lines.push('', 'Decisiones:', data.decisions);
  if (data.commitments.length) {
    lines.push('', 'Compromisos:');
    for (const c of data.commitments) {
      lines.push(`- ${c.title} — ${c.assignedName ?? 'Sin asignar'}, vence el ${formatDay(c.dueDate)}`);
    }
  }
  if (data.link) lines.push('', `Ver el acta en el portal: ${data.link}`);
  return lines.join('\n');
}
