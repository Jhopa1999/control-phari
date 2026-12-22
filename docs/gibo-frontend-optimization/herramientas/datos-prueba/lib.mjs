// Utilidades del cargador de datos de prueba. Solo habla con la API real por HTTP
// (cabecera X-Actor-Id, modo dev-header). Los textos viajan como UTF-8 desde Node.
export const ACTORES = {
  admin: 'admin@demo.local',
  jefe: 'jefe@demo.local',
  lider: 'lider@demo.local',
  integrante: 'integrante@demo.local',
};

export class Cliente {
  constructor(base) {
    this.base = base.replace(/\/$/, '');
    this.fallos = [];
    this.llamadas = 0;
  }

  /** Llama a la API; lanza si el estado no es 2xx. Devuelve JSON (o null si 204). */
  async llamar(actor, metodo, ruta, cuerpo, { form, esperar } = {}) {
    const headers = { 'X-Actor-Id': actor };
    let body;
    if (form) {
      body = form;
    } else if (cuerpo !== undefined) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
      body = JSON.stringify(cuerpo);
    }
    this.llamadas += 1;
    const r = await fetch(this.base + ruta, { method: metodo, headers, body });
    const texto = await r.text();
    let datos = null;
    try { datos = texto ? JSON.parse(texto) : null; } catch { datos = texto; }
    const ok = esperar ? esperar.includes(r.status) : r.status >= 200 && r.status < 300;
    if (!ok) {
      const e = new Error(`${metodo} ${ruta} -> ${r.status} ${typeof datos === 'string' ? datos : JSON.stringify(datos)}`.slice(0, 600));
      e.status = r.status;
      e.datos = datos;
      throw e;
    }
    return datos;
  }

  get(actor, ruta) { return this.llamar(actor, 'GET', ruta); }
  post(actor, ruta, cuerpo) { return this.llamar(actor, 'POST', ruta, cuerpo ?? {}); }
  patch(actor, ruta, cuerpo) { return this.llamar(actor, 'PATCH', ruta, cuerpo ?? {}); }
  put(actor, ruta, cuerpo) { return this.llamar(actor, 'PUT', ruta, cuerpo ?? {}); }
  del(actor, ruta) { return this.llamar(actor, 'DELETE', ruta); }

  /** Ejecuta un paso; si falla lo registra y sigue. Devuelve undefined en fallo. */
  async paso(nombre, fn) {
    try {
      return await fn();
    } catch (e) {
      this.fallos.push({ paso: nombre, error: e.message });
      console.error(`  ! ${nombre}: ${e.message}`);
      return undefined;
    }
  }
}

const DIA = 86400000;
export const hoy = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
export const desplazar = (dias, base = hoy()) => new Date(base.getTime() + dias * DIA);
export const iso = (d) => d.toISOString();
export const fecha = (d) => d.toISOString().slice(0, 10);
export const mes = (d) => d.toISOString().slice(0, 7);
/** Lunes ISO de la semana de la fecha dada. */
export function lunes(d) {
  const x = new Date(d); const dow = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dow); return x;
}
/** Día hábil (lun-vie) más cercano hacia atrás. */
export function habilAtras(d) {
  const x = new Date(d); while ([0, 6].includes(x.getDay())) x.setDate(x.getDate() - 1); return x;
}
