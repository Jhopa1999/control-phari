import { expect, test } from '@playwright/test';

/**
 * Tokens de acceso personales desde /perfil (modo dev-header, actor del
 * storageState). Crea un token con nombre único, comprueba que el valor se
 * muestra una sola vez y lo revoca, de modo que no deja tokens activos.
 */
test.describe('Perfil: tokens de acceso', () => {
  test('crea, copia y revoca un token', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const tokenName = `E2E token ${Date.now()}`;

    await page.goto('/perfil');
    await expect(page.getByRole('heading', { level: 1, name: 'Mi perfil' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tokens de acceso' })).toBeVisible();

    await page.getByRole('button', { name: 'Crear token' }).first().click();
    const createDialog = page.getByRole('dialog', { name: 'Crear token de acceso' });

    // Nombre vacío: error junto al campo.
    await createDialog.getByRole('button', { name: 'Crear token' }).click();
    await expect(createDialog.getByText('Escribe un nombre para el token.')).toBeVisible();

    await createDialog.getByLabel('Nombre').fill(tokenName);
    await createDialog.getByText('90 días').click();
    await createDialog.getByRole('button', { name: 'Crear token' }).click();

    // Diálogo de revelación única.
    const revealDialog = page.getByRole('dialog', { name: 'Token creado' });
    await expect(revealDialog).toBeVisible();
    const value = (await revealDialog.getByTestId('token-value').textContent()) ?? '';
    expect(value).toMatch(/^cphpat_/);

    // Esc y clic fuera no lo cierran.
    await page.keyboard.press('Escape');
    await expect(revealDialog).toBeVisible();

    // Sin copiar, «Listo» pide confirmación y «Volver» lo conserva.
    await revealDialog.getByRole('button', { name: 'Listo' }).click();
    const ask = page.getByRole('alertdialog').or(page.getByRole('dialog', { name: /Cerrar sin copiar/ }));
    await expect(ask.getByText('No has copiado el token.')).toBeVisible();
    await ask.getByRole('button', { name: 'Volver' }).click();
    await expect(revealDialog).toBeVisible();

    await revealDialog.getByRole('button', { name: 'Copiar' }).click();
    await expect(revealDialog.getByRole('button', { name: 'Copiado' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(value);

    await revealDialog.getByRole('button', { name: 'Listo' }).click();
    await expect(revealDialog).toBeHidden();

    // El valor no queda en el almacenamiento del navegador.
    const stored = await page.evaluate(() =>
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
    );
    expect(stored).not.toContain('cphpat_');

    // Fila con estado Activo y último uso «Nunca».
    const row = page.getByRole('row', { name: new RegExp(tokenName) });
    await expect(row.getByText('Activo')).toBeVisible();
    await expect(row.getByText('Nunca')).toBeVisible();

    // Revocar con confirmación.
    await row.getByRole('button', { name: `Revocar token ${tokenName}` }).click();
    await page.getByRole('button', { name: 'Revocar token', exact: true }).click();
    await expect(page.getByRole('row', { name: new RegExp(tokenName) }).getByText('Revocado')).toBeVisible();
  });
});
