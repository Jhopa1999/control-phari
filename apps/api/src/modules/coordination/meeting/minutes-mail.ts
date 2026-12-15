/**
 * Piezas puras del envío del acta por correo: validación de correos, asunto,
 * introducción, pie y cuerpo HTML/texto del acta. Todo valor que viene de la
 * base de datos se escapa antes de entrar al HTML. El HTML usa tablas y estilos
 * en línea (compatible con Outlook), con mejoras progresivas para móvil y modo
 * oscuro en un bloque <style> que el correo no necesita para leerse bien.
 */
import {
  DUE_TONES,
  TONES_DARK,
  TONES_LIGHT,
  commitmentStateLabel,
  dueInfoOf,
  type DueTone,
} from './minutes-tones';

export const MEETING_MAIL_PARAM_CATALOG = 'MEETING_MAIL_PARAM';
export const MEETING_MAIL_PARAM_CODES = {
  subjectTemplate: 'SUBJECT_TEMPLATE',
  intro: 'INTRO',
  maxRecipients: 'MAX_RECIPIENTS',
  footer: 'FOOTER',
} as const;

/** Valores por defecto si el parámetro falta en Maestras. */
export const MEETING_MAIL_DEFAULTS = {
  subjectTemplate: 'Acta: {título} ({fecha})',
  intro: 'Te compartimos el acta de la reunión. El documento completo va adjunto en PDF.',
  footer: 'Acta completa adjunta en PDF: {archivo}',
  maxRecipients: 50,
} as const;

/** Content-ID del logo incrustado en el correo (`<img src="cid:gibo-logo">`). */
export const MINUTES_LOGO_CID = 'gibo-logo';
/** Tamaño con el que se muestra el logo (el PNG adjunto es 2x). */
export const MINUTES_LOGO_WIDTH = 120;
export const MINUTES_LOGO_HEIGHT = 43;

/** Tope superior del parámetro MAX_RECIPIENTS. */
const MAX_RECIPIENTS_CEILING = 200;

/** Filas del resumen del correo; el resto queda en el PDF adjunto. */
const OWN_COMMITMENTS_LIMIT = 5;
const TABLE_COMMITMENTS_LIMIT = 10;
const DECISIONS_ITEMS_LIMIT = 6;
const DECISIONS_CHARS_LIMIT = 600;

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

/** Sustituye {archivo} en el pie editable del correo. */
export function renderFooter(template: string, fileName: string): string {
  return template.replace(/\{archivo\}/gi, fileName).replace(/[\r\n]+/g, ' ').trim();
}

export interface MinutesMailCommitment {
  title: string;
  assignedUserId: string | null;
  assignedName: string | null;
  /** YYYY-MM-DD; null si no tiene fecha. */
  dueDate: string | null;
  /** Código de RECORD_STATE. */
  state: string;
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
  notes: string | null;
  /** Acta cerrada (true) o abierta. */
  closed: boolean;
  commitments: MinutesMailCommitment[];
  /** Enlace al acta en el portal; null si APP_WEB_URL no está definida. */
  link: string | null;
  /** Hoy en la zona del portal (YYYY-MM-DD), para el vencimiento. */
  today: string;
  /** Instante de generación (pie del PDF) y zona horaria del portal. */
  generatedAt: Date;
  timeZone: string;
  /** Nombre de quien ejecuta el envío o la descarga. */
  senderName: string;
  /** Nombre del PDF adjunto. */
  fileName: string;
}

/** Persona que recibe el correo (null en los datos si es un correo externo). */
export interface MinutesMailRecipientView {
  userId: string | null;
  name: string | null;
}

export interface MinutesMailOptions {
  intro: string;
  footer: string;
  recipient: MinutesMailRecipientView;
}

export function durationLabel(minutes: number | null): string | null {
  if (minutes === null) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** dd/mm/aaaa HH:mm en la zona dada. */
export function formatGeneratedAt(instant: Date, timeZone: string): { day: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  return {
    day: `${get('day')}/${get('month')}/${get('year')}`,
    time: `${get('hour')}:${get('minute')}`,
  };
}

/** Líneas no vacías de un texto libre. */
export function nonEmptyLines(value: string | null): string[] {
  return (value ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

/** Partes presentes de una línea de datos, unidas con « · » sin separadores colgando. */
export function summaryLines(data: MinutesMailData): { first: string; second: string } {
  const first = [formatDay(data.date), data.time, durationLabel(data.durationMinutes)].filter(
    (p): p is string => !!p && p.trim() !== '',
  );
  const second = [
    data.processName,
    data.responsibleName ? `Responsable: ${data.responsibleName}` : null,
  ].filter((p): p is string => !!p && p.trim() !== '');
  return { first: first.join(' · '), second: second.join(' · ') };
}

/** Decisiones visibles en el correo: ítems completos hasta el tope. */
export function decisionsPreview(decisions: string | null): {
  items: string[];
  bulleted: boolean;
  truncated: boolean;
} {
  const lines = nonEmptyLines(decisions);
  if (lines.length === 0) return { items: [], bulleted: false, truncated: false };
  if (lines.length === 1) {
    const only = lines[0];
    return only.length > DECISIONS_CHARS_LIMIT
      ? { items: [`${only.slice(0, DECISIONS_CHARS_LIMIT).trimEnd()}…`], bulleted: false, truncated: true }
      : { items: [only], bulleted: false, truncated: false };
  }
  const items: string[] = [];
  let chars = 0;
  for (const line of lines) {
    if (items.length >= DECISIONS_ITEMS_LIMIT || (items.length > 0 && chars + line.length > DECISIONS_CHARS_LIMIT)) {
      return { items, bulleted: true, truncated: true };
    }
    items.push(line);
    chars += line.length;
  }
  return { items, bulleted: true, truncated: false };
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

const C = {
  canvas: '#EBF0F7',
  card: '#FFFFFF',
  fg: '#0F2557',
  muted: '#4B5B78',
  link: '#145CCB',
  primary: '#176BEB',
  header: '#0F2557',
  accent: '#20BFD1',
  hairline: '#E1E8F2',
  soft: '#F1F4F9',
  callout: '#E8F0FE',
  chipBg: '#E6EEFB',
  chipFg: '#0F2557',
} as const;

const HEAD = "Montserrat,'Segoe UI',Arial,sans-serif";
const BODY = "Inter,'Segoe UI',Arial,sans-serif";
const MONO = "Consolas,'Courier New',monospace";

function e(value: string): string {
  return escapeHtml(value);
}

function multiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

/** Reglas del modo oscuro y del móvil. El correo se ve bien aunque se ignoren. */
function buildStyles(): string {
  const dark: Array<[string, 'color' | 'background-color' | 'border-color' | 'border-left-color', string]> = [
    ['bg-canvas', 'background-color', '#08152E'],
    ['bg-card', 'background-color', '#0F2557'],
    ['bg-soft', 'background-color', '#173574'],
    ['bg-callout', 'background-color', '#14306A'],
    ['bg-chip', 'background-color', '#1B3470'],
    ['t-fg', 'color', '#FFFFFF'],
    ['t-muted', 'color', '#B8C4DB'],
    ['t-link', 'color', '#20BFD1'],
    ['t-chip', 'color', '#E6EEFB'],
    ['hair', 'border-color', '#1E3A74'],
  ];
  for (const tone of DUE_TONES) {
    const d = TONES_DARK[tone];
    const k = tone.toLowerCase();
    dark.push([`row-${k}`, 'background-color', d.rowBg]);
    dark.push([`rule-${k}`, 'border-left-color', d.rule]);
    dark.push([`badge-${k}`, 'background-color', d.badgeBg]);
    dark.push([`badge-${k}`, 'color', d.badgeFg]);
    dark.push([`nu-${k}`, 'color', d.badgeFg]);
  }
  const plain = dark.map(([cls, prop, value]) => `    .${cls}{${prop}:${value} !important;}`).join('\n');
  const outlook = dark
    .map(([cls, prop, value]) => {
      const attr = prop === 'background-color' ? 'data-ogsb' : 'data-ogsc';
      return `  [${attr}] .${cls}{${prop}:${value} !important;}`;
    })
    .join('\n');
  return [
    ':root{color-scheme:light dark;supported-color-schemes:light dark;}',
    '@media (prefers-color-scheme: dark){',
    plain,
    '}',
    outlook,
    '@media (max-width:480px){',
    '    .m-pad{padding-left:16px !important;padding-right:16px !important;}',
    '    .m-hide{display:none !important;}',
    '    .m-title{font-size:18px !important;line-height:24px !important;}',
    '    .m-thead{display:none !important;}',
    '    .m-block{display:block !important;width:100% !important;box-sizing:border-box;}',
    '    .m-label{display:inline !important;}',
    '    .m-rule{border-left-width:3px !important;}',
    '    .m-first{padding:10px 10px 4px !important;border-bottom:0 !important;}',
    '    .m-mid{padding:0 10px 4px !important;border-bottom:0 !important;}',
    '    .m-last{padding:0 10px 10px !important;}',
    '    .m-btn{width:100% !important;}',
    '}',
  ].join('\n');
}

function sectionTitle(text: string, count?: number): string {
  const counter =
    count === undefined
      ? ''
      : ` <span class="t-muted" style="font-weight:500;color:${C.muted};">(${count})</span>`;
  return `<span class="t-fg" style="font-family:${HEAD};font-size:15px;line-height:20px;font-weight:700;color:${C.fg};">${e(text)}${counter}</span>`;
}

function badge(tone: DueTone, label: string): string {
  const c = TONES_LIGHT[tone];
  const k = tone.toLowerCase();
  return `<span class="badge-${k}" style="display:inline-block;background-color:${c.badgeBg};color:${c.badgeFg};font-family:${BODY};font-size:12px;line-height:16px;font-weight:600;padding:3px 8px;border-radius:10px;">${e(label)}</span>`;
}

function nuanceHtml(tone: DueTone, nuance: string): string {
  return `<span class="nu-${tone.toLowerCase()}" style="font-family:${BODY};font-size:11px;line-height:15px;color:${TONES_LIGHT[tone].badgeFg};">${e(nuance)}</span>`;
}

/** Compromisos propios de la persona destinataria (nunca para un correo externo). */
export function ownCommitments(
  data: MinutesMailData,
  recipient: MinutesMailRecipientView,
): MinutesMailCommitment[] {
  if (!recipient.userId) return [];
  return data.commitments.filter((c) => c.assignedUserId === recipient.userId);
}

function ownBlock(data: MinutesMailData, own: MinutesMailCommitment[]): string {
  if (own.length === 0) return '';
  const shown = own.slice(0, OWN_COMMITMENTS_LIMIT);
  const rows = shown
    .map((c, i) => {
      const info = dueInfoOf(c.dueDate, c.state, data.today);
      const due = c.dueDate ? `Vence ${formatDay(c.dueDate)}` : 'Sin fecha';
      const border = i === 0 ? '' : `border-top:1px solid ${C.hairline};`;
      return `<tr><td class="hair" style="${border}padding:8px 0;">
<div class="t-fg" style="font-family:${BODY};font-size:14px;line-height:20px;font-weight:600;color:${C.fg};">${e(c.title)}</div>
<div class="t-muted" style="font-family:${BODY};font-size:13px;line-height:18px;color:${C.muted};padding-top:2px;">${e(due)}${info.nuance ? ` · ${nuanceHtml(info.tone, info.nuance)}` : ''} &nbsp;${badge(info.tone, commitmentStateLabel(c.state))}</div>
</td></tr>`;
    })
    .join('\n');
  const more =
    own.length > shown.length
      ? `<tr><td class="t-muted" style="padding:8px 0 0;font-family:${BODY};font-size:13px;line-height:18px;color:${C.muted};">y ${own.length - shown.length} más en el acta adjunta</td></tr>`
      : '';
  return `<tr><td class="m-pad" style="padding:16px 24px 0 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td class="bg-callout" bgcolor="${C.callout}" style="background-color:${C.callout};border-left:4px solid ${C.primary};padding:16px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
<tr><td style="padding:0 0 8px;">${sectionTitle('Tus compromisos', own.length)}</td></tr>
${rows}
${more}
</table>
</td></tr></table>
</td></tr>`;
}

function commitmentRow(data: MinutesMailData, c: MinutesMailCommitment): string {
  const info = dueInfoOf(c.dueDate, c.state, data.today);
  const colors = TONES_LIGHT[info.tone];
  const k = info.tone.toLowerCase();
  const bg = `bgcolor="${colors.rowBg}"`;
  const cell = (cls: string, extra: string): string =>
    `class="m-block hair row-${k}${cls}" ${bg} style="background-color:${colors.rowBg};border-bottom:1px solid ${C.hairline};padding:10px;vertical-align:top;font-family:${BODY};font-size:13px;line-height:19px;${extra}"`;
  const label = (text: string): string =>
    `<span class="m-label t-muted" style="display:none;mso-hide:all;font-size:11px;font-weight:600;color:${C.muted};">${text}: </span>`;
  const responsible = c.assignedName
    ? `<span class="t-fg" style="color:${C.fg};">${e(c.assignedName)}</span>`
    : `<span class="t-muted" style="color:${C.muted};">Sin asignar</span>`;
  const due = c.dueDate
    ? `<span class="t-fg" style="color:${C.fg};">${e(formatDay(c.dueDate))}</span>${info.nuance ? `<br />${nuanceHtml(info.tone, info.nuance)}` : ''}`
    : `<span class="t-muted" style="color:${C.muted};">Sin fecha</span>`;
  // En móvil las celdas se apilan como una tarjeta: el filete sigue a la izquierda
  // de todas (mr-*) y solo la última lleva el separador (m-mid / m-first / m-last).
  const stacked = ` rule-${k} m-rule`;
  const hiddenRule = `border-left:0 solid ${colors.rule};`;
  return `<tr>
<td width="243" class="m-block m-first hair row-${k} rule-${k}" ${bg} style="background-color:${colors.rowBg};border-left:3px solid ${colors.rule};border-bottom:1px solid ${C.hairline};padding:10px;vertical-align:top;font-family:${BODY};font-size:13px;line-height:19px;font-weight:600;"><span class="t-fg" style="color:${C.fg};">${e(c.title)}</span></td>
<td width="121" ${cell(` m-mid${stacked}`, hiddenRule)}>${label('Responsable')}${responsible}</td>
<td width="77" ${cell(` m-mid${stacked}`, hiddenRule)}>${label('Vence')}${due}</td>
<td width="111" ${cell(` m-last${stacked}`, hiddenRule)}>${label('Estado')}${badge(info.tone, commitmentStateLabel(c.state))}</td>
</tr>`;
}

function commitmentsBlock(data: MinutesMailData): string {
  const title = `<tr><td class="m-pad" style="padding:24px 24px 8px 24px;">${sectionTitle('Compromisos de la reunión', data.commitments.length)}</td></tr>`;
  if (data.commitments.length === 0) {
    return `${title}
<tr><td class="m-pad" style="padding:0 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td class="bg-soft t-muted" bgcolor="${C.soft}" style="background-color:${C.soft};padding:12px 16px;font-family:${BODY};font-size:14px;line-height:22px;color:${C.muted};">Esta reunión no registró compromisos.</td></tr></table></td></tr>`;
  }
  const shown = data.commitments.slice(0, TABLE_COMMITMENTS_LIMIT);
  const th = (text: string, width: number): string =>
    `<th scope="col" width="${width}" align="left" class="bg-soft t-muted" bgcolor="${C.soft}" style="background-color:${C.soft};padding:8px 10px;font-family:${BODY};font-size:11px;line-height:16px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:${C.muted};text-align:left;">${text}</th>`;
  const more =
    data.commitments.length > shown.length
      ? `<tr><td colspan="4" class="t-muted" style="padding:10px;font-family:${BODY};font-size:13px;line-height:19px;color:${C.muted};">y ${data.commitments.length - shown.length} más en el acta adjunta</td></tr>`
      : '';
  return `${title}
<tr><td class="m-pad" style="padding:0 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;">
<thead><tr class="m-thead">${th('Compromiso', 243)}${th('Responsable', 121)}${th('Vence', 77)}${th('Estado', 111)}</tr></thead>
<tbody>
${shown.map((c) => commitmentRow(data, c)).join('\n')}
${more}
</tbody>
</table>
</td></tr>`;
}

function decisionsBlock(data: MinutesMailData): string {
  const preview = decisionsPreview(data.decisions);
  if (preview.items.length === 0) return '';
  const title = `<tr><td class="m-pad" style="padding:24px 24px 8px 24px;">${sectionTitle('Decisiones')}</td></tr>`;
  const text = `font-family:${BODY};font-size:14px;line-height:22px;color:${C.fg};`;
  const items = preview.bulleted
    ? preview.items
        .map(
          (item) =>
            `<tr><td width="16" valign="top" class="t-fg" style="padding:0 0 6px;${text}">&bull;</td><td valign="top" class="t-fg" style="padding:0 0 6px;${text}">${e(item)}</td></tr>`,
        )
        .join('\n')
    : `<tr><td colspan="2" class="t-fg" style="${text}">${multiline(preview.items[0])}</td></tr>`;
  const more = preview.truncated
    ? `<tr><td colspan="2" class="t-muted" style="padding:2px 0 0;font-family:${BODY};font-size:13px;line-height:18px;color:${C.muted};">… sigue en el acta adjunta</td></tr>`
    : '';
  return `${title}
<tr><td class="m-pad" style="padding:0 24px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
${items}
${more}
</table></td></tr>`;
}

function buttonBlock(data: MinutesMailData): string {
  if (!data.link) return '';
  return `<tr><td class="m-pad" style="padding:24px 24px 8px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="m-btn"><tr><td align="center" bgcolor="${C.primary}" style="background-color:${C.primary};border-radius:8px;padding:12px 24px;"><a href="${e(data.link)}" title="Abrir el acta en GIBO" style="display:block;font-family:${BODY};font-size:15px;line-height:20px;font-weight:600;color:#FFFFFF;text-decoration:none;">Ver acta en GIBO</a></td></tr></table>
</td></tr>`;
}

function preheaderOf(data: MinutesMailData): string {
  const tail = [
    data.commitments.length > 0
      ? `${data.commitments.length} ${data.commitments.length === 1 ? 'compromiso' : 'compromisos'}`
      : null,
    'acta completa en PDF',
  ].filter((p): p is string => p !== null);
  const suffix = ` · ${tail.join(' · ')}`;
  const room = 90 - suffix.length;
  const title = data.title.length > room ? `${data.title.slice(0, Math.max(room - 1, 1)).trimEnd()}…` : data.title;
  return `${title}${suffix}`;
}

export function buildMinutesHtml(data: MinutesMailData, options: MinutesMailOptions): string {
  const { first, second } = summaryLines(data);
  const own = ownCommitments(data, options.recipient);
  const greeting = options.recipient.name ? `Hola, ${options.recipient.name}.` : 'Hola.';
  const chip = data.requestCode
    ? `<div style="padding:0 0 6px;"><span class="bg-chip t-chip" style="display:inline-block;background-color:${C.chipBg};color:${C.chipFg};font-family:${MONO};font-size:12px;line-height:16px;font-weight:600;padding:2px 8px;border-radius:4px;">${e(data.requestCode)}</span></div>`
    : '';
  const dataLines = [first, second]
    .filter((line) => line !== '')
    .map(
      (line) =>
        `<div class="t-muted" style="font-family:${BODY};font-size:14px;line-height:22px;color:${C.muted};">${e(line)}</div>`,
    )
    .join('\n');
  const footerLine = renderFooter(options.footer, data.fileName);

  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html lang="es" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<meta name="supported-color-schemes" content="light dark" />
<title>${e(data.title)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style type="text/css">
${buildStyles()}
</style>
</head>
<body class="bg-canvas" bgcolor="${C.canvas}" style="margin:0;padding:0;background-color:${C.canvas};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.canvas};">${e(preheaderOf(data))}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="bg-canvas" bgcolor="${C.canvas}" style="background-color:${C.canvas};">
<tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" class="bg-card hair" bgcolor="${C.card}" style="max-width:600px;background-color:${C.card};border:1px solid ${C.hairline};">
<tr><td bgcolor="${C.header}" style="background-color:${C.header};padding:20px 24px;" class="m-pad">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr>
<td align="left" valign="middle"><img src="cid:${MINUTES_LOGO_CID}" alt="GIBO" width="${MINUTES_LOGO_WIDTH}" height="${MINUTES_LOGO_HEIGHT}" style="display:block;border:0;outline:none;text-decoration:none;width:${MINUTES_LOGO_WIDTH}px;height:${MINUTES_LOGO_HEIGHT}px;" /></td>
<td align="right" valign="middle" class="m-hide" style="font-family:${BODY};font-size:12px;line-height:16px;font-weight:600;color:#FFFFFF;">Acta de reunión</td>
</tr></table>
</td></tr>
<tr><td bgcolor="${C.accent}" height="3" style="background-color:${C.accent};height:3px;line-height:3px;font-size:1px;">&nbsp;</td></tr>
<tr><td class="m-pad bg-card" bgcolor="${C.card}" style="padding:24px 24px 0 24px;background-color:${C.card};">
<div class="t-fg" style="font-family:${BODY};font-size:16px;line-height:24px;font-weight:600;color:${C.fg};">${e(greeting)}</div>
<div class="t-muted" style="font-family:${BODY};font-size:14px;line-height:22px;color:${C.muted};padding-top:4px;">${multiline(options.intro)}</div>
</td></tr>
<tr><td class="m-pad" style="padding:16px 24px 0 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td class="bg-soft" bgcolor="${C.soft}" style="background-color:${C.soft};border-left:4px solid ${C.primary};padding:16px;">
${chip}
<div class="t-fg m-title" style="font-family:${HEAD};font-size:20px;line-height:26px;font-weight:700;color:${C.fg};padding:0 0 8px;">${e(data.title)}</div>
${dataLines}
</td></tr></table>
</td></tr>
${ownBlock(data, own)}
${commitmentsBlock(data)}
${decisionsBlock(data)}
${buttonBlock(data)}
<tr><td height="24" style="height:24px;line-height:24px;font-size:1px;">&nbsp;</td></tr>
</table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;">
<tr><td class="m-pad t-muted" style="padding:16px 24px 0 24px;font-family:${BODY};font-size:12px;line-height:18px;color:${C.muted};">
<div>${e(footerLine)}</div>
<div>Enviado desde GIBO por ${e(data.senderName)}</div>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Texto plano
// ---------------------------------------------------------------------------

function textCommitment(data: MinutesMailData, c: MinutesMailCommitment): string {
  const info = dueInfoOf(c.dueDate, c.state, data.today);
  const due = c.dueDate ? `vence ${formatDay(c.dueDate)}${info.nuance ? ` (${info.nuance})` : ''}` : 'sin fecha';
  return `- ${c.title} — ${c.assignedName ?? 'Sin asignar'}, ${due}, ${commitmentStateLabel(c.state)}`;
}

export function buildMinutesText(data: MinutesMailData, options: MinutesMailOptions): string {
  const { first, second } = summaryLines(data);
  const own = ownCommitments(data, options.recipient);
  const lines: string[] = [
    options.recipient.name ? `Hola, ${options.recipient.name}.` : 'Hola.',
    options.intro,
    '',
    data.requestCode ? `${data.requestCode} · ${data.title}` : data.title,
    ...[first, second].filter((l) => l !== ''),
  ];
  if (own.length) {
    lines.push('', `Tus compromisos (${own.length}):`);
    for (const c of own.slice(0, OWN_COMMITMENTS_LIMIT)) lines.push(textCommitment(data, c));
    if (own.length > OWN_COMMITMENTS_LIMIT) {
      lines.push(`y ${own.length - OWN_COMMITMENTS_LIMIT} más en el acta adjunta`);
    }
  }
  lines.push('', `Compromisos de la reunión (${data.commitments.length}):`);
  if (data.commitments.length === 0) {
    lines.push('Esta reunión no registró compromisos.');
  } else {
    for (const c of data.commitments.slice(0, TABLE_COMMITMENTS_LIMIT)) {
      lines.push(textCommitment(data, c));
    }
    if (data.commitments.length > TABLE_COMMITMENTS_LIMIT) {
      lines.push(`y ${data.commitments.length - TABLE_COMMITMENTS_LIMIT} más en el acta adjunta`);
    }
  }
  const decisions = decisionsPreview(data.decisions);
  if (decisions.items.length) {
    lines.push('', 'Decisiones:');
    for (const item of decisions.items) lines.push(decisions.bulleted ? `- ${item}` : item);
    if (decisions.truncated) lines.push('… sigue en el acta adjunta');
  }
  if (data.link) lines.push('', `Ver acta en GIBO: ${data.link}`);
  lines.push('', renderFooter(options.footer, data.fileName), `Enviado desde GIBO por ${data.senderName}`);
  return lines.join('\n');
}
