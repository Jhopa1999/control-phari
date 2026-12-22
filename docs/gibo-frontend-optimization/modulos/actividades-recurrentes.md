# M05 · Actividades recurrentes

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 15. `/actividades-recurrentes` (Actividades recurrentes) |
| Nota inicial (rúbrica de la sección 16) | **88,8 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 88,8 < 95 |
| Hallazgos | H-005 (Alta), H-014 (Media), H-037 (Media), H-012 (Baja), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-actividades_recurrentes](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-actividades_recurrentes.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- A 1440×900 muestra «Qué me toca» con tres contadores en cero y un estado vacío; ocupa el 47 % de la vista (H-012). El botón más alto mide 66 px (la tarjeta de contadores clicable).
- `button[aria-label="Vencidas: 0. Ir al grupo"]` falla `label-content-name-mismatch` con jefe, líder e integrante (H-005).
- Con el administrador ocupa el 58 % de la vista; el inventario indica que no tiene la pestaña «Qué me toca».

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-005](../08-matriz-de-hallazgos.md#h-005) | Alta | Accesibilidad | Mi trabajo, Actividades recurrentes y Portafolio | −10 |
| [H-014](../08-matriz-de-hallazgos.md#h-014) | Media | Funcionalidad y permisos | Peticiones que el rol no puede satisfacer | −5 |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-012](../08-matriz-de-hallazgos.md#h-012) | Baja | Aprovechamiento del espacio | Pantallas con poca ocupación a 1440×900 (jefe) | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-037, Media) = 87 |
| Funcionalidad | 10 % | 80 | Base 85: Solo carga y pestañas; no hay ocurrencias vencidas en los datos y no se probaron la definición, completar ocurrencia ni el calendario. El integrante recibe 2 errores 403 de `users`. − 5 (H-014, Media) = 80 |
| Aprovechamiento del espacio | 10 % | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-012, Baja) = 90 |
| Accesibilidad | 5 % | 78 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 10 (H-005, Alta) − 2 (H-032, Baja) = 78 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **88,8** | |

## No evaluado, con motivo

- Calendario, Gestión y Cumplimiento: no se capturaron; la definición y completar ocurrencia abren diálogos que el ejecutor no localizó con su selector.
- Ocurrencias vencidas: el manifiesto de datos no las incluye.

## Veredicto y siguiente paso

No aprobado: 88,8 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-005: Que el `aria-label` empiece por el texto visible («Vencidas, 0. Ir al grupo»). Corrección de texto, sin cambio visual.
1. H-014: Condicionar las peticiones a las capacidades de `/me/permissions` que ya conoce el cliente.
1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
