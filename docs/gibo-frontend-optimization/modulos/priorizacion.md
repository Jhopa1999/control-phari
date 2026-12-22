# M08 · Priorización

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 19. `/demanda/priorizacion` (Priorización) |
| Nota inicial (rúbrica de la sección 16) | **89,8 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 89,8 < 95 |
| Hallazgos | H-017 (Media), H-018 (Media), H-019 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-demanda_priorizacion](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp)
- [EV-FLU-03-priorizacion](../evidencias/antes/flujos/EV-FLU-03-priorizacion.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Ocho criterios con peso y escala 1 a 5; muestra el score vigente y su banda. La pantalla mide 1982 px (H-018).
- El formulario de evaluación y el detalle ya registrado conviven sin aclarar cuál manda (H-019).
- El control de justificación mide 80 px: es un área de texto, no un campo de línea; el valor de 80 px que el detector reportó como «input» no es una inconsistencia.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-017](../08-matriz-de-hallazgos.md#h-017) | Media | Experiencia de usuario | Triage y Priorización: ubicación de la acción principal | −5 |
| [H-018](../08-matriz-de-hallazgos.md#h-018) | Media | Aprovechamiento del espacio | Triage y Priorización: longitud del formulario | −5 |
| [H-019](../08-matriz-de-hallazgos.md#h-019) | Media | Experiencia de usuario | Priorización: evaluación vigente frente a formulario vacío | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-017, Media) − 5 (H-019, Media) = 82 |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 10 % | 100 | Base 100: Evaluar los ocho criterios con la interfaz (paso 3): estado BACKLOG_PRIORIZADO. |
| Aprovechamiento del espacio | 10 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-018, Media) = 87 |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **89,8** | |

## No evaluado, con motivo

- Guardar con valores parciales y mensajes de validación.

## Veredicto y siguiente paso

No aprobado: 89,8 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-017: Barra de acciones fija al pie de la columna del formulario (ya propuesta en `design-system-desktop.md` §7).
1. H-018: Formulario en dos columnas desde `lg` (regla de `design-system-desktop.md` §7) y la ficha de la solicitud como panel lateral, no debajo.
1. H-019: Decidir con el propietario del producto si el formulario debe precargar la evaluación vigente o indicar «Nueva evaluación reemplaza la de 22 dic 2026».

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
