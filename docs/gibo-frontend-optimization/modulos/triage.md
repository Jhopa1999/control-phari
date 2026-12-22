# M07 · Triage

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 18. `/demanda/triage` (Triage) |
| Nota inicial (rúbrica de la sección 16) | **90,8 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 90,8 < 95 |
| Hallazgos | H-017 (Media), H-018 (Media), H-039 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-demanda_triage](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_triage.webp)
- [EV-FLU-02-triage](../evidencias/antes/flujos/EV-FLU-02-triage.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Maestro-detalle con lista de 3 pendientes y 17 «Otras solicitudes»; el formulario tiene bloque «Activo base», clasificación en cuatro selectores, procesos que intervienen, responsable, dependencias, observaciones y decisión.
- La pantalla mide 2044 px: el botón de guardar está arriba y la decisión abajo (H-017); la ficha de la solicitud se repite debajo y la «Sugerencia de IA» queda al final (H-018).
- El rol integrante recibe el estado de sin acceso (17 %), como corresponde.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-017](../08-matriz-de-hallazgos.md#h-017) | Media | Experiencia de usuario | Triage y Priorización: ubicación de la acción principal | −5 |
| [H-018](../08-matriz-de-hallazgos.md#h-018) | Media | Aprovechamiento del espacio | Triage y Priorización: longitud del formulario | −5 |
| [H-039](../08-matriz-de-hallazgos.md#h-039) | Media | Arquitectura frontend (fuera de la rúbrica) | Vistas de más de 1000 líneas | 0 (ya reflejado) |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-017, Media) = 87 |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 10 % | 100 | Base 100: Decidir el triage con la interfaz (paso 2): Continuar, proceso y activo, estado EN_TRIAGE. |
| Aprovechamiento del espacio | 10 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-018, Media) = 87 |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **90,8** | |

## No evaluado, con motivo

- Devolver y Rechazar (motivo ≥ 10 caracteres) y el botón «Sugerir con IA» (IA sin configurar).
- Superficies secundarias: el ejecutor no localizó botón de apertura.

## Veredicto y siguiente paso

No aprobado: 90,8 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-017: Barra de acciones fija al pie de la columna del formulario (ya propuesta en `design-system-desktop.md` §7).
1. H-018: Formulario en dos columnas desde `lg` (regla de `design-system-desktop.md` §7) y la ficha de la solicitud como panel lateral, no debajo.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
