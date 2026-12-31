# Evidencia del PR-C de la ola 5 (BL-102, formularios)
Capturas «antes» (`evidencias/antes/ola-5c/`) y «después» (esta carpeta) de Triage y Priorización, tomadas en la réplica Linux de la CI (contenedor `mcr.microsoft.com/playwright:v1.63.0-noble`, Postgres propio, API y web con faketime en `2026-12-22 15:04:00`, datos de `datos-prueba`). «Antes» es el código de `origin/main` (`e70c73b`) sobre el mismo servidor; «después» es la rama `bl102-ola5-pr-c`. Jefe, claro y oscuro, 1440×900, 1366×768 y 390×844. Estados: `completo`, `devolver`, `error` (Devolver sin motivo), `error-continuar` (Continuar sin proceso ni activo) e `ia` (respuesta simulada de la sugerencia) en Triage; `sin-evaluacion`, `con-evaluacion` y `error` en Priorización. `metricas.json` guarda las cajas medidas (tema claro). Pendiente de validación del usuario con estas capturas antes de fusionar (riesgo medio a alto del plan).
## Mediciones (px, solicitud REGISTRADA sin proceso para Triage)
| Medida | Antes | Después |
| --- | --- | --- |
| Triage, alto del formulario a 1440×900 (lista abierta) | 1400 | 1122 (criterio < 1200 cumplido) |
| Triage, alto a 1366×768 | 1400 | 1122 |
| Triage a 390 px | 1939 | 1924 |
| Priorización sin evaluación vigente, 1440×900 | 955 | 1012 (+57 por la barra de acción pegajosa) |
| Priorización con evaluación vigente, 1440×900 | 1017 | 1070 |
| Botón de envío a 1440×900 (fondo del botón) | 120 (barra del detalle) | 888 (barra al pie; visible sin desplazar) |
| Botón a 1366×768 (fondo del botón; ventana de 768) | 120 | 756 (visible) |
| Botones de envío en el DOM | 1 | 1 |
| Ficha de la solicitud, 1440×900 con lista abierta | debajo del formulario | debajo (el detalle mide 780 px, por debajo del umbral de 960 px) |
- La ficha lateral aparece con un detalle de 960 px o más (lista plegada a 1440, o ventanas de 1920). La spec lo comprueba a 1920×1080 y la apilada a 1366×768.
- Priorización no encoge: gana por la acción al pie del formulario y la ficha lateral, no por columnas (criterio 3 de la especificación). Su altura sube por la barra de acción.
- En Triage, el formulario pasa a dos columnas con contenido útil de 640 px o más (746 px a 1440 con la lista abierta). Decisión y Motivo quedan a todo el ancho antes de la barra.
- Las capturas de elemento del formulario se descartaron: la barra pegajosa sale en medio de la imagen al capturar un elemento más alto que la ventana. Las capturas de ventana sí son fieles.
## Pruebas
- `e2e/ola5-formularios.spec.ts`, describe «PR-C»: 9 de 9 (paridad del cuerpo de `POST /triage` con Continuar y con Devolver y de `POST /asset`; botón único y visible; altura < 1200 px; ficha lateral por contenedor; Priorización con el detalle registrado bajo el formulario; orden de Tab en 1440, 700 y 390 px; foco al primer error sin quedar bajo las barras; axe sin violaciones con Devolver y con errores a 1440, 1366 y 390 px en claro y oscuro).
- Regresión de los flujos tocados (`ola5-formularios`, `web-lib`, `demanda-oleada1`, `flujo-demanda-feliz`, `ai-triage-suggestion`, `solicitud-devuelta-reenvio`, `activo-asociacion-estado`, `lista-plegable`, `accessibility`, `acceso-oleada3`, `busqueda-global`): 274 de 274 con BD solo seed.
- Regresión visual en la réplica Linux: 86 de 94 pasaron sin cambios y fallaron exactamente las 8 líneas base previstas (`triage-*` y `priorizacion-*`). Se regeneraron solo esas 8 y una segunda pasada las dio por buenas (8 de 8).
## Lo que no se pudo evaluar o no se ejecutó
- La paridad del cuerpo de Triage no se ejecutó contra el código base: la revisión temporal de `origin/main` en el árbol de trabajo fue bloqueada. El cuerpo esperado sale de `handleSubmit` (sin cambios) y la paridad de Priorización (PR-A, escrita contra el código base) pasa sin editarse.
- No se ejecutó la suite completa `npm run test:e2e` ni `flujos-por-rol.mjs`; el flujo Triage → Priorización por la interfaz lo cubre `flujo-demanda-feliz`.
- Los pares de contraste marcados «por medir» en la especificación (texto de error y botón destructivo en oscuro, `bg-card/95` sobre contenido) no se midieron uno a uno: axe (reglas AA de contraste) pasa en ambos temas con Devolver y con errores.
- Lector de pantalla y revisión experta de accesibilidad: sin probar.
- Panel de IA con respuesta simulada: no hay credenciales de AWS en el entorno aislado.
- Fallos locales conocidos (`catalogs.spec.ts:149`, `cierre-documentos.spec.ts:452`, `reuniones-participantes.spec.ts:192`, doc 16): esos archivos no se ejecutaron en este PR y no se atribuyen a él.
