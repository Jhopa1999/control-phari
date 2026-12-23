# 16. Diagnóstico de los fallos e2e de la línea base

Paso previo de la Ola 2 (BL-102). Analiza los 7 fallos persistentes de la suite e2e registrados en [12 §3.1](12-resultados-de-pruebas-linea-base.md#31-línea-base-ejecutada-en-la-ola-0) y los clasifica como problema del entorno aislado, flakiness o bug real. No cambia el producto (`apps/`, `packages/`).

## 1. Cómo se reprodujo

- Fecha: 2026-12-23. Rama `ola2a-tokens-wide` sobre `a2777e3`. Entorno aislado de [herramientas/entorno-aislado.md](herramientas/entorno-aislado.md) (Postgres 5434, API 3101 con `AUTH_MODE=dev-header`, web 3100 con `next dev`), base nueva con el seed y los datos de `herramientas/datos-prueba` (918 llamadas, 0 pasos con fallo). No se tocó la base de desarrollo (5433) ni los puertos 3000 y 3001.
- Comando: `npx playwright test <specs>` con `E2E_WEB_URL`, `E2E_API_URL` y `DATABASE_URL` apuntando a la base aislada (la utilidad de limpieza `apps/api/test-utils/e2e-cleanup.ts` y `semanal-validaciones.spec.ts` leen `DATABASE_URL`).
- Comprobación cruzada: la API se reinició contra una segunda base del mismo contenedor con solo el seed (`gibo_seed`, 3 requisitos de cierre base, sin festivos ni asignaciones de auditoría), que es lo que tiene la CI. Esa base se eliminó al terminar.
- Cuidado al ejecutar un spec por línea (`archivo.spec.ts:NNN`): en `describe.serial` los datos los crean pruebas anteriores del mismo bloque, así que ejecutar una sola da `Cannot read properties of undefined` aunque la prueba esté bien. Es lo que explica ese mensaje en `cierre-documentos` de la tabla de 12 §3.1. Para diagnosticar se corrieron los archivos completos.

## 2. Resultado

| # | Spec y línea | Clasificación | Causa | Acción |
| ---: | --- | --- | --- | --- |
| 1 | `bitacora-integracion.spec.ts:213` | Entorno + spec frágil | La prueba completa una actividad recurrente «hoy» y busca su sugerencia en la bitácora del integrante. Con los datos de auditoría ese día tiene 10 sugerencias (tareas planificadas) y la hoja solo muestra 5 hasta pulsar «Ver las 5 restantes». La sugerencia propia queda oculta | **Corregida en la spec**: expande «Ver las N restantes» si existe, igual que ya hace `showAllPendingProjects` en `cierre-documentos` |
| 2 | `capacidad-semanal-aceptacion.spec.ts:245` | Entorno | La spec exige «una BD aislada, sin otras excepciones en esas fechas». Los datos de auditoría (`fases/04-capacidad.mjs`) cargan festivos globales «Nochebuena (medio día)» el 24-12 y «Navidad» el 25-12. Al borrar las excepciones propias de la prueba quedan esas y la celda muestra 118 % (35 h de 29,75 h) en vez de 83 % | Sin cambio. Pasa en la base solo con seed |
| 3 | `catalogs.spec.ts:149` | Entorno (procedimiento) | Con la base aislada y `DATABASE_URL` apuntando a ella pasa 3 de 3. Si `DATABASE_URL` apunta a otra base (el `.env` del repositorio apunta a la de desarrollo, 5433), `cleanupE2ECatalog()` limpia esa otra base, `HIGH` queda en la base de la API y `createItem` recibe 409. Reproducido con una base señuelo: falla `catalogs:69` y `catalogs:149`, como en la línea base | Sin cambio en la spec. Se documenta el procedimiento (§3) |
| 4 | `cierre-documentos.spec.ts:452` | Entorno + spec frágil | La spec fija «0 de 4 aprobados» (3 requisitos base del seed y el propio). Los datos de auditoría (`fases/06-conocimiento.mjs`) añaden dos base, «Acta de entrega y aceptación» y «Manual de usuario», y la ficha muestra «0 de 6» | **Corregida en la spec**: el total sale de `GET /requests/:id/closure` y la lista de pendientes sale de `baseReqs` |
| 5 | `cierre-documentos.spec.ts:577` | Entorno | Mismo origen que el 4: `projectBi` lo crea una prueba anterior del bloque serie y el fallo del 4 la dejaba sin ejecutar. Con el 4 corregido sigue fallando en otra línea: el líder demo es líder de BI y de Integraciones en los datos de auditoría (`/me/permissions`: `FIBI` y `FIID`), así que ve los documentos pendientes de un proyecto de Integraciones, cosa que la spec da por imposible («líder, solo BI»). La API se comporta bien | Sin cambio. Pasa en la base solo con seed |
| 6 | `reuniones-participantes.spec.ts:192` | Entorno | La spec supone que el integrante no es de Integraciones. Los datos de auditoría lo hacen miembro de `FIID` y falla la comprobación inicial `el integrante no es de Integraciones`. El alcance se comporta como debe | Sin cambio. Pasa en la base solo con seed |
| 7 | `semanal-validaciones.spec.ts:260` | Flakiness / cascada | En la línea base figura «sin ejecutar»: es una prueba de un bloque en serie que no corre si falla una anterior (`:83`, intermitente). Pasa 3 de 3 sola y en archivo completo con `DATABASE_URL` correcta. No se reprodujo | Sin cambio. Vigilar |

Resumen: 0 bugs reales de producto, 6 por el entorno aislado (casos 1 a 6; en el 1 y el 4 además había una spec frágil, ya corregida) y 1 flakiness o cascada (caso 7). Con la base de solo seed pasan los seis archivos: 39 pruebas bien, 1 omitida por la propia spec (`E2E_DB_CONTAINER` sin definir en `cierre-documentos`) y 0 fallos.

### Los cuatro intermitentes

`semanal-borrador.spec.ts:99`, `semanal-validaciones.spec.ts:83`, `shell-navigation.spec.ts:55` y `shell-navigation.spec.ts:101` fallaron en la suite completa y pasaron 3 de 3 aisladas. Esta vez los archivos `shell-navigation`, `semanal-borrador` y `semanal-validaciones` pasaron completos en la base de auditoría. Siguen sin causa identificada: no hay evidencia para llamarlos bug y se mantienen como flakiness bajo carga (la suite completa dura 20 minutos con `next dev`).

## 3. Cómo correr la e2e para que la comparación sea válida

1. Para la suite funcional completa usa una base solo con seed (la de la CI), no la de auditoría. Con la de auditoría fallan por datos los casos 2, 5 y 6 y, hasta esta corrección, el 1 y el 4.
2. Define siempre `DATABASE_URL` hacia la misma base que usa la API. La limpieza de `E2E_CATALOG` y la de `semanal-validaciones` leen esa variable; si apunta a otra base, la limpieza no alcanza los datos de la prueba y aparecen fallos de duplicado (caso 3). Si además existe el `.env` raíz (apunta a la base de desarrollo) y no hay variable en el entorno, la limpieza actúa sobre esa base de desarrollo, solo sobre `E2E_CATALOG`.
3. No ejecutes una prueba de un bloque `describe.serial` por línea: ejecuta el archivo.
4. La regresión visual y las mediciones de pantallas sí usan la base de auditoría, porque necesitan volumen.

Comparación para las olas siguientes: la tabla de 12 §3.1 se lee con este diagnóstico. Una prueba de los casos 2, 5 o 6 que falle en la base de auditoría no es una regresión; en la base solo con seed debe pasar.

## 4. Hallazgos nuevos

Ninguno. Ningún fallo corresponde a un defecto de producto, por lo que no se agregan entradas a [08](08-matriz-de-hallazgos.md).

## 5. Cambios realizados

- `e2e/cierre-documentos.spec.ts`: el total de requisitos y la lista de pendientes dejan de fijar el número 4 y los tres nombres base; salen de la API y de `baseReqs`.
- `e2e/bitacora-integracion.spec.ts`: la prueba de la actividad recurrente sugerida expande «Ver las N restantes» antes de buscar su fila.

Ambos cambios solo tocan specs, sin reglas de negocio ni código de producto. Las pruebas corregidas (`bitacora-integracion:213` y `cierre-documentos:452`) pasan en las dos bases, la de auditoría y la de solo seed. En la de auditoría siguen fallando por datos los casos 2, 5 y 6.
