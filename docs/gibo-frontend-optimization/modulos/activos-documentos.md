# M15 · Activos y Documentos

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 31. `/activos/catalogo` (Activos)<br>32. `/activos/catalogo/[id]` (Ficha del activo)<br>33. `/activos/documentos` (Documentos)<br>49. `/activos/catalogo/[id]/historial` (Historial del activo, ruta antigua) |
| Nota inicial (rúbrica de la sección 16) | **88,8 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 88,8 < 95 |
| Hallazgos | H-015 (Media), H-021 (Media), H-037 (Media), H-039 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-activos_catalogo](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_catalogo.webp)
- [EV-VIS-jefe-activos_documentos](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_documentos.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Catálogo: 20 activos con código, proceso, responsable y estado; búsqueda y tres filtros; filas de 40 px. Tres controles por fila (H-021). «Nuevo activo» abre un panel de 560 px con 14 campos y «Editar» con 13; 0 violaciones de axe.
- Documentos: 22 filas de 52 px; el administrador recibe 403 de `documents` y de `assets`.
- `/activos/catalogo/[id]/historial` redirige a `?tab=solicitudes` con los cuatro roles (verificado).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-015](../08-matriz-de-hallazgos.md#h-015) | Media | Funcionalidad y permisos | Ficha del activo (`/activos/catalogo/[id]`) con líder e integrante | −5 |
| [H-021](../08-matriz-de-hallazgos.md#h-021) | Media | Sistema de diseño | Acciones por fila en Activos y Maestras | −5 |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-039](../08-matriz-de-hallazgos.md#h-039) | Media | Arquitectura frontend (fuera de la rúbrica) | Vistas de más de 1000 líneas | 0 (ya reflejado) |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-021, Media) − 5 (H-037, Media) = 82 |
| Funcionalidad | 10 % | 80 | Base 85: Catálogo y Documentos cargan con jefe; la ficha del activo da 404 al líder y al integrante (H-015) y el administrador recibe 403. Alta, edición, publicación y versiones no se probaron. − 5 (H-015, Media) = 80 |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **88,8** | |

## No evaluado, con motivo

- Editor Markdown, historial de versiones y flujo Borrador → Aprobación → Vigente: no se recorrieron. Las capturas de Documentos no se revisaron una a una.

## Veredicto y siguiente paso

No aprobado: 88,8 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-015: Repetir con un activo asociado al proceso del líder. Si el alcance es correcto, el mensaje debería explicar que no tiene acceso en lugar de «no encontrado» (la política de no revelar existencia se mantiene en solicitudes).
1. H-021: Aplicar `RowActions` de forma uniforme (una acción principal y el resto en «…»); pendiente BL-029.
1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
