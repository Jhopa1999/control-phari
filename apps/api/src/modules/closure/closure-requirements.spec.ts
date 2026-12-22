import {
  applicableRequirements,
  pickRequirementDocument,
  requirementBlocker,
  requirementNameKey,
  requirementStatusFor,
  requirementsProgress,
} from './closure-requirements';
import {
  extensionAllowed,
  parseArchivoMaxMb,
  parseTiposArchivo,
} from './closure-params';

const BI = 'proc-bi';
const INT = 'proc-int';
const IA = 'proc-ia';

const base = (id: string, excluded: string[] = [], active = true) => ({
  id,
  scope: 'BASE',
  processId: null,
  active,
  excludedProcessIds: excluded,
});
const proc = (id: string, processId: string, active = true) => ({
  id,
  scope: 'PROCESO',
  processId,
  active,
  excludedProcessIds: [] as string[],
});

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id);

describe('applicableRequirements (resolución por proyecto)', () => {
  const catalog = [
    base('arquitectura'),
    base('acta'),
    base('manual'),
    proc('plantilla-bi', BI),
    proc('contrato-datos', INT),
  ];

  it('un proyecto de BI exige los tres base más la plantilla de BI', () => {
    expect(ids(applicableRequirements(catalog, [BI]))).toEqual([
      'arquitectura',
      'acta',
      'manual',
      'plantilla-bi',
    ]);
  });

  it('un proyecto de Integraciones exige los tres base más el contrato de datos', () => {
    expect(ids(applicableRequirements(catalog, [INT]))).toEqual([
      'arquitectura',
      'acta',
      'manual',
      'contrato-datos',
    ]);
  });

  it('un proyecto multiproceso exige la unión del principal y los participantes (D8)', () => {
    expect(ids(applicableRequirements(catalog, [BI, INT]))).toEqual([
      'arquitectura',
      'acta',
      'manual',
      'plantilla-bi',
      'contrato-datos',
    ]);
  });

  it('un proceso involucrado sin requisitos propios solo exige los base', () => {
    expect(ids(applicableRequirements(catalog, [IA]))).toEqual(['arquitectura', 'acta', 'manual']);
  });

  it('un base excluido en el único proceso involucrado deja de exigirse', () => {
    const list = [base('arquitectura'), base('acta', [BI]), base('manual')];
    expect(ids(applicableRequirements(list, [BI]))).toEqual(['arquitectura', 'manual']);
  });

  it('un base excluido solo en algunos procesos involucrados se sigue exigiendo', () => {
    const list = [base('acta', [BI])];
    expect(ids(applicableRequirements(list, [BI, INT]))).toEqual(['acta']);
  });

  it('un base excluido en todos los procesos involucrados deja de exigirse', () => {
    const list = [base('acta', [BI, INT])];
    expect(applicableRequirements(list, [BI, INT])).toEqual([]);
  });

  it('una exclusión en un proceso ajeno al proyecto no lo afecta', () => {
    const list = [base('acta', [IA])];
    expect(ids(applicableRequirements(list, [BI]))).toEqual(['acta']);
  });

  it('los requisitos inactivos nunca se exigen', () => {
    const list = [base('acta', [], false), proc('plantilla-bi', BI, false), base('manual')];
    expect(ids(applicableRequirements(list, [BI]))).toEqual(['manual']);
  });

  it('sin procesos involucrados se exigen los base y ninguno de proceso', () => {
    expect(ids(applicableRequirements(catalog, []))).toEqual(['arquitectura', 'acta', 'manual']);
  });
});

describe('estado y bloqueos del requisito', () => {
  it('deriva el estado del documento ligado', () => {
    expect(requirementStatusFor(null)).toBe('PENDIENTE');
    expect(requirementStatusFor('BORRADOR')).toBe('CARGADO');
    expect(requirementStatusFor('PENDIENTE_APROBACION')).toBe('EN_APROBACION');
    expect(requirementStatusFor('RECHAZADO')).toBe('RECHAZADO');
    expect(requirementStatusFor('VIGENTE')).toBe('APROBADO');
    expect(requirementStatusFor('ARCHIVADA')).toBe('PENDIENTE');
  });

  it('los bloqueos nombran el requisito que falta', () => {
    expect(requirementBlocker('Manual técnico', 'PENDIENTE')).toBe(
      'Falta aprobar: Manual técnico (sin cargar).',
    );
    expect(requirementBlocker('Manual técnico', 'CARGADO')).toContain('sin enviar a aprobación');
    expect(requirementBlocker('Manual técnico', 'EN_APROBACION')).toContain('en aprobación');
    expect(requirementBlocker('Manual técnico', 'RECHAZADO')).toContain('rechazado');
    expect(requirementBlocker('Manual técnico', 'APROBADO')).toBeNull();
  });

  it('el progreso cuenta los aprobados y es 100 % si no se exige nada', () => {
    expect(requirementsProgress(['APROBADO', 'PENDIENTE', 'CARGADO', 'APROBADO'])).toEqual({
      total: 4,
      approved: 2,
      percent: 50,
    });
    expect(requirementsProgress([])).toEqual({ total: 0, approved: 0, percent: 100 });
  });

  it('de varios documentos prefiere el activo; si todos están rechazados o archivados, el más reciente', () => {
    const old = { id: 'a', status: 'RECHAZADO', createdAt: new Date('2026-01-01') };
    const rejected = { id: 'b', status: 'RECHAZADO', createdAt: new Date('2026-02-01') };
    const active = { id: 'c', status: 'BORRADOR', createdAt: new Date('2026-01-15') };
    expect(pickRequirementDocument([old, active, rejected])?.id).toBe('c');
    expect(pickRequirementDocument([old, rejected])?.id).toBe('b');
    expect(pickRequirementDocument([])).toBeNull();
  });

  it('la clave de nombre ignora tildes, mayúsculas y espacios repetidos', () => {
    expect(requirementNameKey('  Manual   TÉCNICO ')).toBe('manual tecnico');
  });
});

describe('parámetros CIERRE_PARAM', () => {
  it('ARCHIVO_MAX_MB usa el valor válido o 25 por defecto', () => {
    expect(parseArchivoMaxMb('40')).toBe(40);
    expect(parseArchivoMaxMb(undefined)).toBe(25);
    expect(parseArchivoMaxMb('0')).toBe(25);
    expect(parseArchivoMaxMb('abc')).toBe(25);
    expect(parseArchivoMaxMb('500')).toBe(25);
  });

  it('TIPOS_ARCHIVO acepta comas, espacios y puntos; sin valor usa los de por defecto', () => {
    expect(parseTiposArchivo('PDF, .docx ; zip')).toEqual(['pdf', 'docx', 'zip']);
    expect(parseTiposArchivo('')).toContain('pdf');
    expect(parseTiposArchivo(undefined)).toContain('xlsx');
    expect(parseTiposArchivo('###')).toContain('md');
  });

  it('la extensión se valida contra la lista, con jpeg equivalente a jpg', () => {
    const allowed = ['pdf', 'jpg'];
    expect(extensionAllowed('a.PDF', allowed)).toBe(true);
    expect(extensionAllowed('foto.jpeg', allowed)).toBe(true);
    expect(extensionAllowed('a.exe', allowed)).toBe(false);
    expect(extensionAllowed('sinextension', allowed)).toBe(false);
  });
});
