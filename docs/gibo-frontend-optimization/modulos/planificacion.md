# M10 · Planificación

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 21. `/seguimiento/plan` (Planificación) |
| Nota inicial (rúbrica de la sección 16) | **92,4 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 92,4 < 95 |
| Hallazgos | H-009 (Media), H-039 (Media), H-022 (Baja), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-seguimiento_plan](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_plan.webp)
- [EV-VIS-jefe-oscuro-seguimiento_plan](../evidencias/antes/auditoria-visual/oscuro/EV-VIS-jefe-oscuro-seguimiento_plan.webp)
- [EV-FLU-06-plan-fase-tarea](../evidencias/antes/flujos/EV-FLU-06-plan-fase-tarea.webp)
- [EV-FLU-07-plan-enviar](../evidencias/antes/flujos/EV-FLU-07-plan-enviar.webp)
- [EV-LH-plan](../evidencias/antes/lighthouse/EV-LH-plan.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- A 1440×900 muestra solo la lista de 7 solicitudes (3 en planificación, 4 en ejecución) y un panel vacío con un texto de otra pantalla (H-022).
- La consola registra un 404 `GET /requests/:id/plan` al abrir la planificación de una solicitud sin plan; lo produce la propia pantalla (se anota, no se juzga).
- `plan-view` tiene 1807 líneas y 33 `useState` (H-039).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-009](../08-matriz-de-hallazgos.md#h-009) | Media | Rendimiento | Mi trabajo y Planificación | 0 (ya reflejado) |
| [H-039](../08-matriz-de-hallazgos.md#h-039) | Media | Arquitectura frontend (fuera de la rúbrica) | Vistas de más de 1000 líneas | 0 (ya reflejado) |
| [H-022](../08-matriz-de-hallazgos.md#h-022) | Baja | Experiencia de usuario | Planificación: estado inicial | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-022, Baja) = 90 |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 10 % | 100 | Base 100: Crear plan, fase y tarea con responsable, fechas y 8 h (paso 6) y enviar a autorización (7) con la interfaz. |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 96 | Base 96: Lighthouse producción: 96 (3 corridas), CLS 0,117. |
| **Total ponderado** | 100 % | **92,4** | |

## No evaluado, con motivo

- Tabla y Kanban del plan, importar/exportar Excel, guía del plan, dependencias y participantes: la pantalla se midió sin solicitud elegida.
- El ejecutor no encontró botón de apertura para las superficies secundarias.

## Veredicto y siguiente paso

No aprobado: 92,4 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-022: Texto propio de la pantalla («Elige una solicitud para ver o armar su plan») y, si hay una sola solicitud pendiente, abrirla.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
