import { join, resolve, sep } from 'node:path';
import {
  durationLabel,
  formatDay,
  formatGeneratedAt,
  type MinutesMailData,
} from './minutes-mail';
import { FONTS_DIR, logoSvg } from './minutes-assets';
import { TONES_LIGHT, commitmentStateLabel, dueInfoOf } from './minutes-tones';

/**
 * Acta de reunión en PDF con pdfmake (JavaScript puro, sin navegador). Las
 * fuentes (Inter y Montserrat, licencia OFL, subconjunto latino) van en
 * `apps/api/assets/fonts`. El archivo se arma en memoria; no se escribe a disco.
 */

/** Nodo del documento de pdfmake (estructura abierta). */
type Node = string | { [key: string]: unknown } | Node[];

interface PdfMakeLike {
  setFonts(fonts: Record<string, Record<string, string>>): void;
  setLocalAccessPolicy(policy: (path: string) => boolean): void;
  setUrlAccessPolicy(policy: (url: string) => boolean): void;
  createPdf(definition: Record<string, unknown>): { getBuffer(): Promise<Buffer> };
}

const C = {
  navy: '#0F2557',
  muted: '#4B5B78',
  blue: '#145CCB',
  primary: '#176BEB',
  cyan: '#20BFD1',
  rule: '#D5DCE8',
  soft: '#F1F4F9',
  white: '#FFFFFF',
} as const;

const PAGE_WIDTH = 595.28;
const MARGIN_X = 40;
const CONTENT_WIDTH = 515;

let configured: PdfMakeLike | null = null;

/** Configura (una sola vez) pdfmake: fuentes locales y sin acceso a URLs ni a otras rutas. */
function pdfmake(): PdfMakeLike {
  if (configured) return configured;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const lib = require('pdfmake') as PdfMakeLike;
  const font = (file: string): string => join(FONTS_DIR, file);
  lib.setFonts({
    Inter: {
      normal: font('Inter-Regular.woff'),
      bold: font('Inter-SemiBold.woff'),
      italics: font('Inter-Regular.woff'),
      bolditalics: font('Inter-SemiBold.woff'),
    },
    InterMedium: {
      normal: font('Inter-Medium.woff'),
      bold: font('Inter-Medium.woff'),
      italics: font('Inter-Medium.woff'),
      bolditalics: font('Inter-Medium.woff'),
    },
    Montserrat: {
      normal: font('Montserrat-Bold.woff'),
      bold: font('Montserrat-Bold.woff'),
      italics: font('Montserrat-Bold.woff'),
      bolditalics: font('Montserrat-Bold.woff'),
    },
  });
  const fontsRoot = resolve(FONTS_DIR) + sep;
  lib.setLocalAccessPolicy((path) => resolve(path).startsWith(fontsRoot));
  lib.setUrlAccessPolicy(() => false);
  configured = lib;
  return lib;
}

/** Normaliza a NFC todos los textos (tildes y ñ como un solo carácter). */
function deepNfc<T>(value: T): T {
  if (typeof value === 'string') return value.normalize('NFC') as T;
  if (Array.isArray(value)) return value.map((v) => deepNfc(v)) as T;
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, deepNfc(v)]),
    ) as T;
  }
  return value;
}

function sectionHeader(text: string, count?: number): Node {
  const title: Node[] = [{ text, font: 'Montserrat', fontSize: 12, color: C.navy }];
  if (count !== undefined) {
    title.push({ text: ` (${count})`, font: 'Inter', fontSize: 12, color: C.muted });
  }
  return {
    stack: [
      { text: title, decor: true },
      {
        decor: true,
        margin: [0, 4, 0, 0],
        canvas: [
          { type: 'line', x1: 0, y1: 1, x2: CONTENT_WIDTH, y2: 1, lineWidth: 0.5, lineColor: C.rule },
          { type: 'rect', x: 0, y: 0, w: 28, h: 2, color: C.primary },
        ],
      },
    ],
    headlineLevel: 1,
    margin: [0, 18, 0, 8],
  };
}

function paragraph(text: string | null, empty: string): Node {
  const value = text?.trim();
  return value
    ? { text: value, lineHeight: 1.4 }
    : { text: empty, color: C.muted };
}

function pill(text: string, bg: string, fg: string): Node {
  return {
    table: {
      body: [
        [
          {
            text,
            bold: true,
            fontSize: 8.5,
            color: fg,
            fillColor: bg,
            margin: [6, 2, 6, 2],
          },
        ],
      ],
    },
    layout: 'noBorders',
    margin: [0, 0, 0, 0],
  };
}

function dataBlock(data: MinutesMailData): Node {
  const entries: Array<[string, string | null]> = [
    ['Fecha', formatDay(data.date)],
    ['Hora', data.time],
    ['Duración', durationLabel(data.durationMinutes)],
    ['Proceso', data.processName],
    ['Responsable', data.responsibleName],
    ['Solicitud relacionada', data.requestCode],
  ];
  const present = entries.filter(([, value]) => value !== null && value.trim() !== '');
  const cell = (entry: [string, string | null] | undefined): Node =>
    entry
      ? {
          stack: [
            {
              text: entry[0].toUpperCase(),
              bold: true,
              fontSize: 8,
              color: C.muted,
              characterSpacing: 0.4,
            },
            { text: entry[1] ?? '', fontSize: 10.5, margin: [0, 1, 0, 6] },
          ],
        }
      : { text: '' };
  const rows: Node[][] = [];
  for (let i = 0; i < present.length; i += 2) {
    rows.push([cell(present[i]), cell(present[i + 1])]);
  }
  return {
    margin: [0, 12, 0, 0],
    table: {
      widths: ['*'],
      body: [
        [
          {
            table: { widths: ['*', '*'], body: rows },
            layout: 'noBorders',
          },
        ],
      ],
    },
    layout: {
      fillColor: () => C.soft,
      hLineWidth: () => 0,
      vLineWidth: (i: number) => (i === 0 ? 3 : 0),
      vLineColor: () => C.cyan,
      paddingLeft: () => 10,
      paddingRight: () => 10,
      paddingTop: () => 10,
      paddingBottom: () => 4,
    },
  };
}

function participantsBlock(data: MinutesMailData): Node[] {
  const internal = [...data.participants].sort((a, b) => a.localeCompare(b, 'es'));
  const externals = data.externalParticipants;
  const total = internal.length + externals.length;
  const header = sectionHeader('Participantes', total);
  if (total === 0) return [header, { text: 'Sin participantes registrados.', color: C.muted }];
  const names: Node[] = [
    ...internal.map<Node>((name) =>
      data.responsibleName && name === data.responsibleName
        ? { text: [name, { text: ' · Responsable', color: C.muted }], margin: [0, 0, 0, 3] }
        : { text: name, margin: [0, 0, 0, 3] },
    ),
    ...externals.map<Node>((name) => ({
      text: [name, { text: ' (externo)', color: C.muted }],
      margin: [0, 0, 0, 3],
    })),
  ];
  const half = Math.ceil(names.length / 2);
  return [
    header,
    {
      columns: [
        { width: '*', stack: names.slice(0, half) },
        { width: '*', stack: names.slice(half) },
      ],
      columnGap: 12,
    },
  ];
}

function commitmentsBlock(data: MinutesMailData): Node[] {
  const header = sectionHeader('Compromisos', data.commitments.length);
  if (data.commitments.length === 0) {
    return [
      header,
      {
        table: {
          widths: ['*'],
          body: [[{ text: 'Sin compromisos registrados.', color: C.muted, margin: [10, 10, 10, 10] }]],
        },
        layout: { fillColor: () => C.soft, hLineWidth: () => 0, vLineWidth: () => 0 },
      },
    ];
  }
  const head = (text: string, alignment: 'left' | 'center' = 'left'): Node => ({
    text: text.toUpperCase(),
    bold: true,
    fontSize: 8,
    color: C.white,
    fillColor: C.navy,
    alignment,
  });
  const body: Node[][] = [
    [head('#', 'center'), head('Compromiso'), head('Responsable'), head('Vence'), head('Estado')],
  ];
  data.commitments.forEach((c, index) => {
    const info = dueInfoOf(c.dueDate, c.state, data.today);
    const colors = TONES_LIGHT[info.tone];
    body.push([
      { text: String(index + 1), alignment: 'center', color: C.muted },
      { text: c.title, font: 'InterMedium' },
      c.assignedName ? { text: c.assignedName } : { text: 'Sin asignar', color: C.muted },
      c.dueDate
        ? {
            stack: [
              { text: formatDay(c.dueDate) },
              ...(info.nuance ? [{ text: info.nuance, fontSize: 8, color: colors.badgeFg }] : []),
            ],
          }
        : { text: 'Sin fecha', color: C.muted },
      {
        text: commitmentStateLabel(c.state),
        bold: true,
        fontSize: 8.5,
        color: colors.badgeFg,
        fillColor: colors.badgeBg,
      },
    ]);
  });
  return [
    header,
    {
      fontSize: 9.5,
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths: [22, '*', 110, 62, 84],
        body,
      },
      layout: {
        hLineWidth: (i: number) => (i === 0 ? 0 : 0.5),
        vLineWidth: () => 0,
        hLineColor: () => C.rule,
        paddingLeft: () => 6,
        paddingRight: () => 6,
        paddingTop: () => 5,
        paddingBottom: () => 5,
      },
    },
  ];
}

/** Definición del documento de pdfmake (exportada para las pruebas). */
export function buildMinutesDocDefinition(
  input: MinutesMailData,
  options: { compress?: boolean } = {},
): Record<string, unknown> {
  const data = deepNfc(input);
  const heading = data.requestCode ? `${data.requestCode} · ${data.title}` : data.title;
  const generated = formatGeneratedAt(data.generatedAt, data.timeZone);
  const logoLight = logoSvg('negativo');
  const logoDark = logoSvg('positivo');
  const shortHeading = heading.length > 60 ? `${heading.slice(0, 59).trimEnd()}…` : heading;

  const content: Node[] = [
    ...(data.requestCode
      ? [
          {
            text: data.requestCode,
            bold: true,
            fontSize: 9,
            color: C.blue,
            characterSpacing: 0.5,
            margin: [0, 0, 0, 2],
          } as Node,
        ]
      : []),
    {
      text: data.title,
      font: 'Montserrat',
      fontSize: 20,
      lineHeight: 1.2,
      margin: [0, 0, 0, 6],
    },
    data.closed
      ? pill('Acta cerrada', '#E3F6EA', '#14663A')
      : pill('Acta abierta', '#FEF3C7', '#7A4B00'),
    dataBlock(data),
    ...participantsBlock(data),
    sectionHeader('Agenda'),
    paragraph(data.agenda, 'Sin agenda registrada.'),
    sectionHeader('Decisiones'),
    paragraph(data.decisions, 'Sin decisiones registradas.'),
    ...commitmentsBlock(data),
    ...(data.notes?.trim() ? [sectionHeader('Observaciones'), paragraph(data.notes, '')] : []),
  ];

  return {
    pageSize: 'A4',
    pageMargins: [MARGIN_X, 84, MARGIN_X, 56],
    compress: options.compress ?? true,
    info: {
      title: data.requestCode ? `Acta ${data.requestCode} · ${data.title}` : data.title,
      author: 'GIBO',
      subject: 'Acta de reunión',
      creator: 'GIBO',
    },
    defaultStyle: { font: 'Inter', fontSize: 10, lineHeight: 1.35, color: C.navy },
    header: (currentPage: number): Node =>
      currentPage === 1
        ? [
            {
              absolutePosition: { x: 0, y: 0 },
              canvas: [
                { type: 'rect', x: 0, y: 0, w: PAGE_WIDTH, h: 64, color: C.navy },
                { type: 'rect', x: 0, y: 64, w: PAGE_WIDTH, h: 3, color: C.cyan },
              ],
            },
            { absolutePosition: { x: MARGIN_X, y: 21 }, svg: logoLight, width: 96 },
            {
              absolutePosition: { x: PAGE_WIDTH - MARGIN_X - 200, y: 28 },
              table: {
                widths: [200],
                body: [
                  [
                    {
                      text: 'ACTA DE REUNIÓN',
                      font: 'Montserrat',
                      fontSize: 9,
                      color: C.white,
                      characterSpacing: 1,
                      alignment: 'right',
                    },
                  ],
                ],
              },
              layout: 'noBorders',
            },
          ]
        : [
            { absolutePosition: { x: MARGIN_X, y: 22 }, svg: logoDark, width: 72 },
            {
              absolutePosition: { x: PAGE_WIDTH - MARGIN_X - 330, y: 28 },
              table: {
                widths: [330],
                body: [
                  [{ text: shortHeading, fontSize: 8, color: C.muted, alignment: 'right' }],
                ],
              },
              layout: 'noBorders',
            },
            {
              absolutePosition: { x: MARGIN_X, y: 52 },
              canvas: [
                { type: 'line', x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineWidth: 0.5, lineColor: C.rule },
              ],
            },
          ],
    footer: (currentPage: number, pageCount: number): Node => ({
      margin: [MARGIN_X, 14, MARGIN_X, 0],
      stack: [
        {
          canvas: [
            { type: 'line', x1: 0, y1: 0, x2: CONTENT_WIDTH, y2: 0, lineWidth: 0.5, lineColor: C.rule },
          ],
        },
        {
          margin: [0, 6, 0, 0],
          columns: [
            {
              width: '*',
              text: `Generado por GIBO el ${generated.day} a las ${generated.time}`,
              fontSize: 8,
              color: C.muted,
            },
            {
              width: 'auto',
              text: `Página ${currentPage} de ${pageCount}`,
              fontSize: 8,
              color: C.muted,
              alignment: 'right',
            },
          ],
        },
      ],
    }),
    // Un encabezado de sección no queda solo al final de una página.
    pageBreakBefore: (
      current: { headlineLevel?: number },
      nodes: { getFollowingNodesOnPage(): Array<{ decor?: boolean; headlineLevel?: number }> },
    ): boolean =>
      current.headlineLevel === 1 &&
      nodes.getFollowingNodesOnPage().every((n) => n.decor === true || n.headlineLevel === 1),
    content,
  };
}

/** Genera el PDF del acta en memoria. */
export async function buildMinutesPdf(data: MinutesMailData): Promise<Buffer> {
  return pdfmake().createPdf(buildMinutesDocDefinition(data)).getBuffer();
}

/** Igual que `buildMinutesPdf` pero sin comprimir los flujos (para inspeccionarlos en pruebas). */
export async function buildMinutesPdfUncompressed(data: MinutesMailData): Promise<Buffer> {
  return pdfmake().createPdf(buildMinutesDocDefinition(data, { compress: false })).getBuffer();
}
