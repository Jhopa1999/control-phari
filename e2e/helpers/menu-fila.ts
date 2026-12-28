import type { Locator, Page } from '@playwright/test';

/**
 * Abre «Más acciones para «…»» de una fila y devuelve el ítem de menú pedido.
 * Las acciones de estado (Desactivar, Activar, Retirar) viven en ese menú.
 */
export async function abrirMenuFila(page: Page, fila: Locator, nombre: string | RegExp): Promise<Locator> {
  await fila.getByRole('button', { name: /Más acciones para/ }).click();
  return page.getByRole('menuitem', { name: nombre });
}