# M16 · Controles de gobierno

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 34. `/administracion/frameworks` (Controles de gobierno) |
| Nota inicial (rúbrica de la sección 16) | **88 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 88,0 < 95 |
| Hallazgos | H-004 (Media), H-026 (Media), H-029 (Media), H-037 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-administracion_frameworks](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_frameworks.webp)
- [EV-FLU-16-gobierno-gc4-gc5](../evidencias/antes/flujos/EV-FLU-16-gobierno-gc4-gc5.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Sin solicitud elegida muestra el selector y una lista de 12 de 20 solicitudes con «Abrir» (H-026). El breadcrumb dice «Gobierno» (correcto).
- La ficha de la solicitud muestra GC1–GC5 con su estado (Cumplido, Pendiente), de modo que la información de control sí está visible en otro lugar.
- El detector reporta un botón de 76 px; no se verificó qué elemento es.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-004](../08-matriz-de-hallazgos.md#h-004) | Media | Experiencia de usuario | Siete pantallas que el administrador abre aunque no están en su menú | −5 |
| [H-026](../08-matriz-de-hallazgos.md#h-026) | Media | Experiencia de usuario | Controles de gobierno: elegir solicitud | −5 |
| [H-029](../08-matriz-de-hallazgos.md#h-029) | Media | Funcionalidad y permisos | Controles GC4/GC5: operación desde la interfaz | 0 (ya reflejado) |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-004, Media) − 5 (H-026, Media) = 82 |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-037, Media) = 87 |
| Funcionalidad | 10 % | 85 | Base 85: La pantalla de controles solo se abrió en el flujo; GC4/GC5 se prepararon por la API (paso 16, H-029). |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **88** | |

## No evaluado, con motivo

- Pestañas Controles, Validaciones y bandeja; alta de validación y aprobación de gates por la interfaz.

## Veredicto y siguiente paso

No aprobado: 88,0 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-004: Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación.
1. H-026: Un solo mecanismo: la lista con búsqueda y paginación (BL-081 ya lo pide para Controles).
1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
