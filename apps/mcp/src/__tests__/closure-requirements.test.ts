/**
 * Tools del cierre con documentos requeridos (BL-099), SIN red: el api-client
 * está mockeado. Comprueba que las lecturas se traducen a la llamada correcta,
 * que son de solo lectura y que las escrituras no se exponen como tool.
 */
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { connectInMemory, createMockApi } from './helpers.js';
import type { RecordedCall } from './helpers.js';
import { EXCLUSIONS } from '../tools/exclusions.js';

let client: Client;
let calls: RecordedCall[];

beforeEach(async () => {
  calls = [];
  ({ client } = await connectInMemory(createMockApi(calls)));
});

afterEach(async () => {
  await client.close();
});

async function call(name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  return (await client.callTool({ name, arguments: args })) as CallToolResult;
}

describe('closure.requirements (configuración de documentos de cierre)', () => {
  it('lista la configuración con sus filtros y es de solo lectura', async () => {
    const res = await call('closure.requirements', { scope: 'BASE', active: true });
    assert.notEqual(res.isError, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].path, '/closure/requirements');
    const query = (calls[0].options as { params: { query: Record<string, unknown> } }).params.query;
    assert.equal(query.scope, 'BASE');
    assert.equal(query.active, true);
    const { tools } = await client.listTools();
    const tool = tools.find((t) => t.name === 'closure.requirements');
    assert.equal(tool?.annotations?.readOnlyHint, true);
    assert.equal(tool?.annotations?.destructiveHint, false);
  });

  it('rechaza un alcance inválido sin llamar a la API', async () => {
    const res = await call('closure.requirements', { scope: 'OTRO' });
    assert.equal(res.isError, true);
    assert.equal(calls.length, 0);
  });
});

describe('closure.pendingDocuments (documentos pendientes de Mi trabajo)', () => {
  it('consulta los documentos pendientes del usuario', async () => {
    const res = await call('closure.pendingDocuments', {});
    assert.notEqual(res.isError, true);
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].path, '/closure/pending-documents');
  });
  it('es de solo lectura', async () => {
    const { tools } = await client.listTools();
    const tool = tools.find((t) => t.name === 'closure.pendingDocuments');
    assert.ok(tool);
    assert.equal(tool.annotations?.readOnlyHint, true);
  });
});
describe('closure.checklist (documentos de cierre de un proyecto)', () => {
  it('consulta el checklist de la solicitud por id', async () => {
    const id = '0f6c1d62-6f0c-4c7b-9a39-6f2f2a7f2b11';
    const res = await call('closure.checklist', { id });
    assert.notEqual(res.isError, true);
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].path, '/requests/{id}/closure/requirements');
    assert.deepEqual(calls[0].options, { params: { path: { id } } });
  });

  it('exige el id de la solicitud', async () => {
    const res = await call('closure.checklist', {});
    assert.equal(res.isError, true);
    assert.equal(calls.length, 0);
  });
});

describe('escrituras de documentos requeridos: excluidas con motivo', () => {
  const writes = [
    'POST /closure/requirements',
    'PATCH /closure/requirements/{id}',
    'PUT /closure/requirements/{id}/exclusions',
    'POST /closure/requirements/{id}/guide',
    'DELETE /closure/requirements/{id}/guide',
    'POST /documents/upload',
    'POST /documents/{id}/versions/upload',
  ];

  it('ninguna se expone como tool y todas tienen exclusión permanente con motivo', async () => {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    assert.ok(!names.includes('closure.requirements.create'));
    for (const operation of writes) {
      const exclusion = EXCLUSIONS.find((e) => e.operation === operation);
      assert.ok(exclusion, `Falta la exclusión de ${operation}`);
      assert.equal(exclusion.kind, 'permanente');
      assert.ok(exclusion.reason.length >= 40, `Motivo corto en ${operation}`);
    }
  });

  it('las descargas binarias también están excluidas', () => {
    for (const operation of [
      'GET /closure/requirements/{id}/guide',
      'GET /documents/{id}/versions/{versionId}/download',
    ]) {
      assert.ok(EXCLUSIONS.some((e) => e.operation === operation), operation);
    }
  });
});
