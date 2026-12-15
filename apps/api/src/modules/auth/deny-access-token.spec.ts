import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function controllers(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return controllers(full);
    return name.endsWith('.controller.ts') ? [full] : [];
  });
}

/**
 * Lista cerrada de controladores y rutas que un token de acceso personal no
 * puede usar. Quien añada otra tiene que tocar este test y justificarlo.
 */
describe('@DenyAccessToken (lista cerrada)', () => {
  it('solo aparece en los dos controladores de tokens (clase) y en change-password (método)', () => {
    const found: Record<string, number> = {};
    for (const file of controllers(join(__dirname, '..', '..'))) {
      const count = (readFileSync(file, 'utf8').match(/@DenyAccessToken\(\)/g) ?? []).length;
      if (count > 0) found[file.split(/[\\/]/).pop() as string] = count;
    }
    expect(found).toEqual({
      'access-token.controller.ts': 1,
      'admin-access-token.controller.ts': 1,
      'auth-password.controller.ts': 1,
    });
  });
});
