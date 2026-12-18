import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { integranteActor, jefeActor, liderActor } from '../../testing/capacity-fixtures';
import { RoleCode } from '../auth/role-code';
import { chatDirectText, chatMentionText } from './chat-notification-text';
import { CHAT_PARAM_DEFAULTS, parseChatParams } from './chat-params';
import {
  canCreatePublicChannel,
  canMentionChannel,
  canPublish,
  directKeyOf,
  isWithinEditWindow,
} from './chat-rules';
import { detectBroadcastMentions, normalizeBody, previewText } from './chat-text';
import { chatLink } from './chat.constants';
import { groupedCount } from '../notification/notification-text';

describe('chat-rules', () => {
  it('la clave del directo no depende del orden de las personas', () => {
    expect(directKeyOf('b', 'a')).toBe('a:b');
    expect(directKeyOf('a', 'b')).toBe(directKeyOf('b', 'a'));
  });

  it('solo jefe y líder crean canales públicos (capacidad chat.channel.public.create)', () => {
    expect(canCreatePublicChannel(jefeActor())).toBe(true);
    expect(canCreatePublicChannel(liderActor())).toBe(true);
    expect(canCreatePublicChannel(integranteActor())).toBe(false);
    expect(canCreatePublicChannel({ roleCodes: new Set([RoleCode.ADMIN]) })).toBe(false);
  });

  it('en un canal de solo anuncios publican el dueño, el jefe y el líder', () => {
    const anuncios = { type: 'CANAL' as const, announceOnly: true };
    expect(canPublish(anuncios, 'MIEMBRO', integranteActor())).toBe(false);
    expect(canPublish(anuncios, 'DUENO', integranteActor())).toBe(true);
    expect(canPublish(anuncios, 'MIEMBRO', jefeActor())).toBe(true);
    expect(canPublish(anuncios, 'MIEMBRO', liderActor())).toBe(true);
    expect(canPublish({ type: 'CANAL', announceOnly: false }, 'MIEMBRO', integranteActor())).toBe(true);
    expect(canPublish({ type: 'GRUPO', announceOnly: false }, 'MIEMBRO', integranteActor())).toBe(true);
  });

  it('la ventana de edición es de 15 minutos y 0 la desactiva', () => {
    const sent = new Date('2026-12-18T10:00:00Z');
    expect(isWithinEditWindow(sent, new Date('2026-12-18T10:15:00Z'), 15)).toBe(true);
    expect(isWithinEditWindow(sent, new Date('2026-12-18T10:15:01Z'), 15)).toBe(false);
    expect(isWithinEditWindow(sent, new Date('2026-12-18T10:00:01Z'), 0)).toBe(false);
  });

  it('@canal: dueño, jefe y líder siempre; el resto solo hasta el tope', () => {
    const base = { memberCount: 51, max: 50 };
    expect(canMentionChannel({ ...base, role: 'MIEMBRO', actor: integranteActor() })).toBe(false);
    expect(canMentionChannel({ ...base, role: 'DUENO', actor: integranteActor() })).toBe(true);
    expect(canMentionChannel({ ...base, role: 'MIEMBRO', actor: liderActor() })).toBe(true);
    expect(canMentionChannel({ memberCount: 50, max: 50, role: 'MIEMBRO', actor: integranteActor() })).toBe(true);
  });
});

describe('chat-text', () => {
  it('normaliza saltos de línea y quita caracteres de control, sin tocar el HTML', () => {
    expect(normalizeBody('  hola\r\nmundo\u0000 ')).toBe('hola\nmundo');
    expect(normalizeBody('<script>alert(1)</script>')).toBe('<script>alert(1)</script>');
    expect(normalizeBody('   ')).toBe('');
  });

  it('detecta @canal y @aqui (con o sin tilde) solo como palabra completa', () => {
    expect(detectBroadcastMentions('hola @canal')).toEqual({ canal: true, aqui: false });
    expect(detectBroadcastMentions('@Aquí revisen')).toEqual({ canal: false, aqui: true });
    expect(detectBroadcastMentions('@canales y correo@aqui.com')).toEqual({ canal: false, aqui: false });
  });

  it('la vista previa colapsa espacios y recorta', () => {
    expect(previewText('a\n\n b', 80)).toBe('a b');
    expect(previewText('x'.repeat(100), 10)).toHaveLength(10);
  });
});

describe('chat-params', () => {
  it('sin filas usa los valores por defecto de la especificación', () => {
    expect(parseChatParams([])).toEqual(CHAT_PARAM_DEFAULTS);
    expect(CHAT_PARAM_DEFAULTS).toMatchObject({
      canalesProceso: true,
      edicionMinutos: 15,
      mensajeMaxCaracteres: 4000,
      grupoMaxMiembros: 20,
      envioMaxPorMinuto: 30,
      mencionCanalMax: 50,
      retencionDias: 0,
    });
  });

  it('lee los valores de la maestra y descarta los inválidos', () => {
    const params = parseChatParams([
      { code: 'CANALES_PROCESO', label: '0' },
      { code: 'EDICION_MINUTOS', label: '5' },
      { code: 'GRUPO_MAX_MIEMBROS', label: '1' },
      { code: 'ENVIO_MAX_POR_MINUTO', label: 'abc' },
    ]);
    expect(params.canalesProceso).toBe(false);
    expect(params.edicionMinutos).toBe(5);
    expect(params.grupoMaxMiembros).toBe(CHAT_PARAM_DEFAULTS.grupoMaxMiembros);
    expect(params.envioMaxPorMinuto).toBe(CHAT_PARAM_DEFAULTS.envioMaxPorMinuto);
  });
});

describe('migración chat_gibo', () => {
  const dir = join(__dirname, '../../../prisma/migrations');
  const folder = readdirSync(dir).find((name) => name.endsWith('_chat_gibo')) as string;
  const sql = readFileSync(join(dir, folder, 'migration.sql'), 'utf8');

  it('es aditiva: crea las cuatro tablas y no altera ni borra tablas existentes', () => {
    for (const table of ['chat_conversations', 'chat_members', 'chat_messages', 'chat_mentions']) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
    expect(sql).not.toMatch(/DROP TABLE|DROP COLUMN/);
    expect(sql).not.toMatch(/ALTER TABLE "(users|processes|grants|notifications)"/);
  });

  it('inserta los siete parámetros CHAT_PARAM sin pisar los existentes', () => {
    for (const [code, value] of [
      ['CANALES_PROCESO', '1'],
      ['EDICION_MINUTOS', '15'],
      ['MENSAJE_MAX_CARACTERES', '4000'],
      ['GRUPO_MAX_MIEMBROS', '20'],
      ['ENVIO_MAX_POR_MINUTO', '30'],
      ['MENCION_CANAL_MAX', '50'],
      ['RETENCION_DIAS', '0'],
    ]) {
      expect(sql).toContain(`'CHAT_PARAM', '${code}', '${value}'`);
    }
    expect(sql).toContain('ON CONFLICT ("catalog", "code") DO NOTHING');
  });

  it('no hay borrado en cascada desde users', () => {
    const fromUsers = sql.split('\n').filter((l) => l.includes('REFERENCES "users"'));
    expect(fromUsers.length).toBeGreaterThan(0);
    for (const line of fromUsers) expect(line).toContain('ON DELETE RESTRICT');
  });
});

describe('textos de notificación del chat', () => {
  it('el contador del título agrupado se vuelve a leer', () => {
    const text = chatDirectText({ count: 3, senderName: 'Rafael', body: 'hola' });
    expect(text.title).toBe('3 mensajes nuevos de Rafael');
    expect(groupedCount(text.title)).toBe(3);
    expect(groupedCount(chatDirectText({ count: 1, senderName: 'Rafael', body: 'hola' }).title)).toBe(1);
  });

  it('la mención lleva quién, dónde y la vista previa', () => {
    const one = chatMentionText({ count: 1, senderName: 'Ana', where: 'el canal «Soporte»', body: 'mira esto' });
    expect(one.message).toContain('Ana te mencionó en el canal «Soporte»: mira esto');
    expect(groupedCount(chatMentionText({ count: 4, senderName: 'Ana', where: 'x', body: 'y' }).title)).toBe(4);
  });

  it('el enlace apunta a la conversación y, en menciones, al mensaje', () => {
    expect(chatLink('c1')).toBe('/chat?c=c1');
    expect(chatLink('c1', 'm1')).toBe('/chat?c=c1&m=m1');
  });
});
