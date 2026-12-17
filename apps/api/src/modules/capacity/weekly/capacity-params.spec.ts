import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  CAPACITY_PARAM_DEFAULTS,
  parseCapacityParams,
} from './capacity-params';

describe('parseCapacityParams', () => {
  it('sin filas usa los valores por defecto', () => {
    expect(parseCapacityParams([])).toEqual(CAPACITY_PARAM_DEFAULTS);
  });

  it('lee los valores de la maestra', () => {
    expect(
      parseCapacityParams([
        { code: 'FACTOR_DEDICACION', label: '80' },
        { code: 'UMBRAL_HOLGURA', label: '60' },
        { code: 'UMBRAL_LIMITE', label: '95' },
        { code: 'SEMANAS_VISTA', label: '8' },
      ]),
    ).toEqual({ factorDedicacion: 80, umbralHolgura: 60, umbralLimite: 95, semanasVista: 8 });
  });

  it('vuelve al defecto con valores inválidos o fuera de rango', () => {
    expect(
      parseCapacityParams([
        { code: 'FACTOR_DEDICACION', label: '0' },
        { code: 'UMBRAL_HOLGURA', label: 'abc' },
        { code: 'UMBRAL_LIMITE', label: '101' },
        { code: 'SEMANAS_VISTA', label: '27' },
      ]),
    ).toEqual(CAPACITY_PARAM_DEFAULTS);
  });

  it('umbrales incoherentes (holgura >= límite) vuelven ambos al defecto', () => {
    const params = parseCapacityParams([
      { code: 'UMBRAL_HOLGURA', label: '90' },
      { code: 'UMBRAL_LIMITE', label: '80' },
    ]);
    expect(params.umbralHolgura).toBe(70);
    expect(params.umbralLimite).toBe(90);
  });
});

describe('migración de la capacidad semanal', () => {
  const migrationsDir = join(__dirname, '../../../../prisma/migrations');
  const dir = readdirSync(migrationsDir).find((name) => name.endsWith('_capacidad_semanal'));
  const sql = readFileSync(join(migrationsDir, dir ?? 'missing', 'migration.sql'), 'utf8');

  it('crea las tres tablas', () => {
    for (const table of ['work_schedules', 'work_schedule_days', 'capacity_exceptions']) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
  });

  it('inserta los cuatro parámetros CAPACITY_PARAM sin pisar los existentes', () => {
    for (const [code, value] of [
      ['FACTOR_DEDICACION', '100'],
      ['UMBRAL_HOLGURA', '70'],
      ['UMBRAL_LIMITE', '90'],
      ['SEMANAS_VISTA', '6'],
    ]) {
      expect(sql).toContain(`'CAPACITY_PARAM', '${code}', '${value}'`);
    }
    expect(sql).toContain('ON CONFLICT ("catalog", "code") DO NOTHING');
  });
});
