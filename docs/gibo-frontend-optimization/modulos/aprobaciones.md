# M09 · Aprobaciones

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 20. `/administracion/revision` (Aprobaciones) |
| Nota inicial (rúbrica de la sección 16) | **91,5 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 91,5 < 95 |
| Hallazgos | H-020 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-administracion_revision](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_revision.webp)
- [EV-FLU-04-revision-lider-sin-aprobar](../evidencias/antes/flujos/EV-FLU-04-revision-lider-sin-aprobar.webp)
- [EV-FLU-05-aprobacion](../evidencias/antes/flujos/EV-FLU-05-aprobacion.webp)
- [EV-FLU-08-plan-autorizar](../evidencias/antes/flujos/EV-FLU-08-plan-autorizar.webp)
- [EV-FLU-18-cierre-aprobar-documentos](../evidencias/antes/flujos/EV-FLU-18-cierre-aprobar-documentos.webp)
- [EV-FLU-20-cierre-aprobar](../evidencias/antes/flujos/EV-FLU-20-cierre-aprobar.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Es el módulo con más pasos de flujo verificados por interfaz (5 de 23). Cuatro tablas compactas (45–52 px de fila) con vacíos en una línea y un solo «Actualizar».
- La jerarquía de botones cambia entre las cuatro tablas (H-020).
- Regla de permisos observada: el líder ve la fila pero no el botón «Aprobar» (EV-FLU-04).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-020](../08-matriz-de-hallazgos.md#h-020) | Media | Sistema de diseño | Aprobaciones: jerarquía de acciones | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-020, Media) = 87 |
| Funcionalidad | 10 % | 100 | Base 100: Aprobar el compromiso (paso 5), autorizar el plan (8), aprobar 6 documentos de cierre (18) y aprobar el cierre (20) con la interfaz; el líder no ve «Aprobar» (paso 4). |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **91,5** | |

## No evaluado, con motivo

- Devolver (diálogo con motivo) y Rechazar, aprobar en lote (hasta 25): no se recorrieron.

## Veredicto y siguiente paso

No aprobado: 91,5 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-020: Un único patrón: acción afirmativa rellena, negativa con contorno, el resto en «…». Es el pendiente BL-029 de acciones de fila.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
