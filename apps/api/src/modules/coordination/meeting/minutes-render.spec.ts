import {
  buildMinutesHtml,
  buildMinutesText,
  type MinutesMailData,
  type MinutesMailOptions,
} from './minutes-mail';
import { buildMinutesDocDefinition, buildMinutesPdf, buildMinutesPdfUncompressed } from './minutes-pdf';
import {
  DUE_TONES,
  TONES_DARK,
  TONES_LIGHT,
  contrastRatio,
  dueInfoOf,
} from './minutes-tones';
import { minutesFileName } from './minutes';

function data(overrides: Partial<MinutesMailData> = {}): MinutesMailData {
  return {
    requestCode: 'PRY-0012',
    title: 'Comité <b>de seguimiento</b> & "cierre"',
    date: '2026-03-10',
    time: '09:00',
    durationMinutes: 90,
    processName: 'Coordinación',
    responsibleName: 'Ana Pérez',
    participants: ['Óscar Núñez', 'Ana Pérez', 'Beatriz Gómez'],
    externalParticipants: ['Proveedor <X>'],
    agenda: '1. Revisión\n2. Riesgos',
    decisions: 'Aprobar el plan\nCongelar el alcance',
    notes: 'Observación con ñandú',
    closed: true,
    commitments: [
      { title: 'Entregar informe', assignedUserId: 'u2', assignedName: 'Ana Pérez', dueDate: '2026-03-05', state: 'EN_CURSO' },
      { title: 'Enviar <script>alert(1)</script>', assignedUserId: 'u3', assignedName: 'Luis', dueDate: '2026-03-11', state: 'EN_CURSO' },
      { title: 'Cerrar contrato', assignedUserId: null, assignedName: null, dueDate: null, state: 'BORRADOR' },
      { title: 'Archivar', assignedUserId: 'u2', assignedName: 'Ana Pérez', dueDate: '2026-02-01', state: 'COMPLETADO' },
    ],
    link: 'https://gibo.example/seguimiento/reuniones?meetingId=mt1&x="1"',
    today: '2026-03-10',
    generatedAt: new Date('2026-03-10T15:30:00Z'),
    timeZone: 'America/Lima',
    senderName: 'Carlos <Líder>',
    fileName: 'Acta_comite_2026-03-10.pdf',
    ...overrides,
  };
}

function options(userId: string | null, name: string | null): MinutesMailOptions {
  return {
    intro: 'Te compartimos el acta. <b>No</b> escapar.',
    footer: 'Acta completa adjunta en PDF: {archivo}',
    recipient: { userId, name },
  };
}

describe('HTML del correo del acta', () => {
  it('escapa todo valor de la base de datos', () => {
    const html = buildMinutesHtml(data(), options('u3', 'Luis <b>'));
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>de seguimiento</b>');
    expect(html).toContain('Comité &lt;b&gt;de seguimiento&lt;/b&gt; &amp; &quot;cierre&quot;');
    expect(html).toContain('Enviar &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Hola, Luis &lt;b&gt;.');
    expect(html).toContain('Te compartimos el acta. &lt;b&gt;No&lt;/b&gt; escapar.');
    expect(html).toContain('Enviado desde GIBO por Carlos &lt;Líder&gt;');
    expect(html).toContain('meetingId=mt1&amp;x=&quot;1&quot;');
  });

  it('oculta los campos vacíos y no deja separadores colgando', () => {
    const html = buildMinutesHtml(
      data({ time: null, durationMinutes: null, responsibleName: null, requestCode: null }),
      options(null, null),
    );
    expect(html).not.toContain('No registrada');
    expect(html).not.toContain('Sin responsable');
    expect(html).not.toContain('PRY-0012');
    expect(html).toContain('>10/03/2026<');
    expect(html).toContain('>Coordinación<');
    expect(html).not.toMatch(/ · <\/div>/);
  });

  it('muestra hora, duración y responsable cuando existen', () => {
    const html = buildMinutesHtml(data(), options(null, null));
    expect(html).toContain('10/03/2026 · 09:00 · 1 h 30 min');
    expect(html).toContain('Coordinación · Responsable: Ana Pérez');
    expect(html).toContain('PRY-0012');
  });

  it('«Tus compromisos» solo aparece con compromisos propios y nunca en un correo externo', () => {
    const con = buildMinutesHtml(data(), options('u2', 'Ana Pérez'));
    expect(con).toContain('Tus compromisos');
    expect(con).toContain('(2)');
    expect(con.indexOf('Tus compromisos')).toBeLessThan(con.indexOf('Compromisos de la reunión'));
    const sin = buildMinutesHtml(data(), options('u9', 'Nadie'));
    expect(sin).not.toContain('Tus compromisos');
    const externo = buildMinutesHtml(data(), options(null, null));
    expect(externo).not.toContain('Tus compromisos');
    expect(externo).toContain('Hola.');
  });

  it('incrusta el logo por CID, lleva texto alternativo y pie con el archivo adjunto', () => {
    const html = buildMinutesHtml(data(), options('u2', 'Ana'));
    expect(html).toContain('src="cid:gibo-logo"');
    expect(html).toContain('alt="GIBO"');
    expect(html).toContain('Acta completa adjunta en PDF: Acta_comite_2026-03-10.pdf');
    expect(html).toContain('Ver acta en GIBO');
    expect(html).toContain('lang="es"');
  });

  it('sin enlace no pinta el botón; sin compromisos ni decisiones muestra el vacío o los omite', () => {
    const html = buildMinutesHtml(data({ link: null, commitments: [], decisions: null }), options(null, null));
    expect(html).not.toContain('Ver acta en GIBO');
    expect(html).toContain('Esta reunión no registró compromisos.');
    expect(html).not.toContain('>Decisiones<');
  });

  it('topa las filas y avisa del resto en el acta adjunta', () => {
    const many = Array.from({ length: 13 }, (_, i) => ({
      title: `Compromiso ${i + 1}`,
      assignedUserId: 'u2',
      assignedName: 'Ana',
      dueDate: '2026-04-01',
      state: 'EN_CURSO',
    }));
    const html = buildMinutesHtml(data({ commitments: many }), options('u2', 'Ana'));
    expect(html).toContain('Compromiso 10');
    expect(html).not.toContain('Compromiso 11<');
    expect(html).toContain('y 3 más en el acta adjunta');
    expect(html).toContain('y 8 más en el acta adjunta');
    expect(html).not.toContain('Hora: ');
  });

  it('la versión de texto refleja el correo', () => {
    const text = buildMinutesText(data(), options('u2', 'Ana'));
    expect(text).toContain('Tus compromisos (2):');
    expect(text).toContain('Ver acta en GIBO:');
    expect(text).toContain('Acta completa adjunta en PDF: Acta_comite_2026-03-10.pdf');
    expect(text).not.toContain('No registrada');
  });
});

describe('vencimiento y paleta', () => {
  it('clasifica por vencimiento', () => {
    expect(dueInfoOf('2026-03-07', 'EN_CURSO', '2026-03-10')).toEqual({ tone: 'VENCIDO', nuance: 'hace 3 d' });
    expect(dueInfoOf('2026-03-10', 'EN_CURSO', '2026-03-10')).toEqual({ tone: 'POR_VENCER', nuance: 'hoy' });
    expect(dueInfoOf('2026-03-12', 'BLOQUEADO', '2026-03-10')).toEqual({ tone: 'POR_VENCER', nuance: 'en 2 d' });
    expect(dueInfoOf('2026-03-14', 'EN_CURSO', '2026-03-10').tone).toBe('EN_PLAZO');
    expect(dueInfoOf(null, 'EN_CURSO', '2026-03-10').tone).toBe('SIN_FECHA');
    expect(dueInfoOf('2020-01-01', 'COMPLETADO', '2026-03-10').tone).toBe('CERRADO');
  });

  it.each(DUE_TONES)('contraste suficiente en el tono %s (claro y oscuro)', (tone) => {
    const light = TONES_LIGHT[tone];
    const dark = TONES_DARK[tone];
    expect(contrastRatio(light.badgeFg, light.badgeBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#0F2557', light.rowBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(light.badgeFg, light.rowBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(light.rule, '#FFFFFF')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark.badgeFg, dark.badgeBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', dark.rowBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.badgeFg, dark.rowBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.rule, dark.rowBg)).toBeGreaterThanOrEqual(3);
  });

  it('contraste de los tokens base', () => {
    expect(contrastRatio('#0F2557', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#4B5B78', '#EBF0F7')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#4B5B78', '#F1F4F9')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#145CCB', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', '#176BEB')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#B8C4DB', '#0F2557')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#B8C4DB', '#173574')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#20BFD1', '#0F2557')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#FFFFFF', '#14306A')).toBeGreaterThanOrEqual(4.5);
  });
});

/** Todos los textos de una definición de pdfmake (recorrido profundo de `text`). */
function textsOf(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(textsOf);
  if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    if (typeof obj.svg === 'string') return [];
    return Object.entries(obj).flatMap(([key, value]) =>
      key === 'text' || key === 'stack' || key === 'columns' || key === 'body' || key === 'table' || key === 'ul' || key === 'ol'
        ? textsOf(value)
        : [],
    );
  }
  return [];
}

/** Texto Unicode de los flujos sin comprimir: tabla ToUnicode de cada fuente. */
function unicodeCharsOf(pdf: Buffer): Set<string> {
  const chars = new Set<string>();
  const raw = pdf.toString('latin1');
  const hex = (value: string) => String.fromCharCode(parseInt(value, 16));
  // pdfkit escribe bfrange con una lista: <ini> <fin> [<u1> <u2> ...]
  for (const m of raw.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const list of m[1].matchAll(/\[([^\]]*)\]/g)) {
      for (const unit of list[1].matchAll(/<([0-9A-Fa-f]{4})>/g)) chars.add(hex(unit[1]));
    }
  }
  for (const m of raw.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const pair of m[1].matchAll(/<[0-9A-Fa-f]{4}>\s*<([0-9A-Fa-f]{4})>/g)) chars.add(hex(pair[1]));
  }
  return chars;
}

describe('PDF del acta', () => {
  it('genera un PDF válido', async () => {
    const pdf = await buildMinutesPdf(data());
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.subarray(pdf.length - 6).toString()).toContain('%%EOF');
    expect(pdf.length).toBeGreaterThan(5000);
  });

  it('usa fuentes con tildes y ñ correctas', async () => {
    const pdf = await buildMinutesPdfUncompressed(
      data({ title: 'Año ñandú ÁÉÍÓÚ ü ¿qué? ¡sí! · — “ ”' }),
    );
    const chars = unicodeCharsOf(pdf);
    for (const ch of 'Añ ñúÁÉÍÓÚü¿¡·—“”óéíá') {
      if (ch === ' ') continue;
      expect(chars.has(ch)).toBe(true);
    }
    expect(chars.has('\uFFFD')).toBe(false);
  });

  it('lleva metadatos, secciones y pie con paginación', async () => {
    const pdf = await buildMinutesPdfUncompressed(data());
    const raw = pdf.toString('latin1');
    expect(raw).toContain('/Title');
    expect(raw).toContain('/Author');
    const chars = unicodeCharsOf(pdf);
    for (const ch of 'ParticipantesAgendaDecisionesCompromisosObservaciones') expect(chars.has(ch)).toBe(true);
  });

  it('el documento contiene las secciones, los datos y el pie esperados', () => {
    const def = buildMinutesDocDefinition(data());
    const body = textsOf(def.content).join('\n');
    for (const expected of [
      'PRY-0012',
      'Comité <b>de seguimiento</b> & "cierre"',
      'Acta cerrada',
      'Participantes',
      'Óscar Núñez',
      'Proveedor <X>',
      '(externo)',
      'Agenda',
      '1. Revisión\n2. Riesgos',
      'Decisiones',
      'Compromisos',
      'Entregar informe',
      'Sin asignar',
      'Sin fecha',
      'Observaciones',
      'Observación con ñandú',
      '10/03/2026',
      '09:00',
      '1 h 30 min',
    ]) {
      expect(body).toContain(expected);
    }
    expect(body).not.toContain('No registrada');
    const footer = textsOf((def.footer as (p: number, n: number) => unknown)(2, 3)).join(' ');
    expect(footer).toContain('Generado por GIBO el 10/03/2026 a las 10:30');
    expect(footer).toContain('Página 2 de 3');
    expect(def.info).toMatchObject({ title: 'Acta PRY-0012 · Comité <b>de seguimiento</b> & "cierre"', author: 'GIBO' });

    // Sin datos opcionales: no aparecen ni la hora ni las observaciones.
    const bare = textsOf(
      buildMinutesDocDefinition(data({ time: null, durationMinutes: null, notes: null, responsibleName: null })).content,
    ).join('\n');
    expect(bare).not.toContain('Observaciones');
    expect(bare).not.toContain('09:00');
    expect(bare).not.toContain('No registrada');
  });

  it('genera varias páginas con muchos compromisos y estados vacíos', async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      title: `Compromiso largo número ${i + 1} con un texto bastante extenso para ocupar espacio`,
      assignedUserId: 'u2',
      assignedName: 'Ana',
      dueDate: '2026-04-01',
      state: 'EN_CURSO',
    }));
    const big = await buildMinutesPdfUncompressed(data({ commitments: many }));
    expect((big.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
    const empty = await buildMinutesPdf(
      data({ participants: [], externalParticipants: [], agenda: null, decisions: null, commitments: [], notes: null, time: null }),
    );
    expect(empty.subarray(0, 5).toString()).toBe('%PDF-');
  });
});

describe('nombre del archivo', () => {
  it('Acta_<slug>_<fecha>.pdf sin tildes ni símbolos', () => {
    expect(minutesFileName('Comité de Planeación: ¡Año Ñandú!', '2026-03-10')).toBe(
      'Acta_comite-de-planeacion-ano-nandu_2026-03-10.pdf',
    );
    expect(minutesFileName('???', '2026-03-10')).toBe('Acta_acta_2026-03-10.pdf');
  });
});
