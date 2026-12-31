# Evidencia del PR-A de la ola 5 (BL-102, formularios)

Capturas «después» de Controles (lista y detalle, 1440×900 y 1366×768, claro y oscuro) tomadas en la réplica Linux de la CI (contenedor `mcr.microsoft.com/playwright:v1.63.0-noble`, Postgres propio, API y web con faketime en `2026-12-22 15:04:00`, datos de `datos-prueba`). «Antes» de Controles: selector `#governance-request` más bandeja de 12 por grupo con «Hay N más. Búscalas en el selector de arriba.» (sin línea base visual; ver `evidencias/antes/`).

## Controles
- Sin solicitud: guía, búsqueda con contador, tabla de 25 por página con «Abrir». A 1366×768 se ven 9 filas completas sin desplazar la página; sin desplazamiento horizontal. La columna «Registro» aparece desde 896 px de contenedor.
- Con solicitud: cabecera compacta (código, título, estado, prioridad) y «Cambiar solicitud». El foco pasa al título al abrir y al buscador al cambiar.
- La búsqueda se conserva al volver; la página se reinicia (anotado en la especificación como aceptable).
- Interacción nueva (⚠10 del plan): cambiar de solicitud pasa por la lista. Pendiente de validación del usuario con estas capturas antes de fusionar.

## Priorización
- Aviso informativo bajo la leyenda cuando hay evaluación vigente. Cambian las 4 líneas base `priorizacion-*` (la solicitud preseleccionada tiene evaluación vigente); es la diferencia prevista (20 083 px, 0,02 de la imagen). Líneas base regeneradas desde la réplica Linux; las otras 90 capturas pasaron sin cambios.

## Pruebas
- `e2e/ola5-formularios.spec.ts`: 4 de 4 (cuerpo del `POST /priority` idéntico con y sin justificación, aviso con la fecha, lista/búsqueda/paginación/«Abrir»/«Cambiar solicitud» sin escrituras, axe y foco).
- Regresión: 231 de 235 en una pasada con carga; los 4 que fallaron (`acceso-oleada3:118`, `accessibility:172` ×2, `demanda-oleada1:139`) pasan al repetirlos aislados (tiempos de compilación del servidor de desarrollo).
