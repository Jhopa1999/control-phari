# M19 · Maestras y estructura (Áreas, Procesos, Solicitantes, Documentos de cierre)

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 38. `/administracion/maestras` (Maestras)<br>39. `/catalogs` (Maestras (ruta operativa original))<br>40. `/administracion/areas` (Áreas)<br>41. `/administracion/procesos` (Procesos)<br>42. `/administracion/solicitantes` (Solicitantes)<br>43. `/administracion/documentos-cierre` (Documentos de cierre) |
| Nota inicial (rúbrica de la sección 16) | **86,4 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 86,4 < 95 |
| Hallazgos | H-007 (Alta), H-004 (Media), H-021 (Media), H-030 (Media), H-037 (Media), H-012 (Baja), H-032 (Baja), H-033 (Baja), H-036 (Baja), H-044 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-administracion_maestras](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_maestras.webp)
- [EV-VIS-dialogo-administracion_maestras-dlg1](../evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-administracion_maestras-dlg1.webp)
- [EV-VIS-jefe-administracion_areas](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_areas.webp)
- [EV-VIS-jefe-administracion_procesos](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_procesos.webp)
- [EV-VIS-jefe-administracion_documentos_cierre](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_documentos_cierre.webp)
- [EV-PER-lider__administracion_maestras](../evidencias/antes/permisos/EV-PER-lider__administracion_maestras.webp)
- [EV-PER-integrante__administracion_maestras](../evidencias/antes/permisos/EV-PER-integrante__administracion_maestras.webp)
- [EV-LH-maestras](../evidencias/antes/lighthouse/EV-LH-maestras.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Maestras: 205 elementos en 9 páginas de 25 filas de 32 px; es la tabla más densa. Muestra códigos crudos y el filtro con «Aplicar» (H-030).
- Áreas (5 filas) y Procesos (4) usan `ui/table` directo; ocupan el 38 % y 34 % de la vista (H-012). En Áreas, «Desactivar» aparece atenuado en «Analitica» (4 procesos activos), coherente con el bloqueo declarado; el motivo no se verificó.
- Documentos de cierre: `landmark-unique` (H-033). `/catalogs` y `/administracion/maestras` son la misma vista (H-036).
- El líder y el integrante ven Maestras en solo lectura (H-044); el administrador abre Maestras sin tenerla en su menú (H-004).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-007](../08-matriz-de-hallazgos.md#h-007) | Alta | Arquitectura de información | Indicador de contexto de la barra superior («Workspace › …») | −10 |
| [H-004](../08-matriz-de-hallazgos.md#h-004) | Media | Experiencia de usuario | Siete pantallas que el administrador abre aunque no están en su menú | −5 |
| [H-021](../08-matriz-de-hallazgos.md#h-021) | Media | Sistema de diseño | Acciones por fila en Activos y Maestras | −5 |
| [H-030](../08-matriz-de-hallazgos.md#h-030) | Media | Experiencia de usuario | Maestras: códigos internos y filtro con botón | −5 |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-012](../08-matriz-de-hallazgos.md#h-012) | Baja | Aprovechamiento del espacio | Pantallas con poca ocupación a 1440×900 (jefe) | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |
| [H-033](../08-matriz-de-hallazgos.md#h-033) | Baja | Accesibilidad | Documentos de cierre (`/administracion/documentos-cierre`) | −2 |
| [H-036](../08-matriz-de-hallazgos.md#h-036) | Baja | Arquitectura de información | Dos URL para una pantalla | −2 |
| [H-044](../08-matriz-de-hallazgos.md#h-044) | Baja | Experiencia de usuario | Maestras en solo lectura para líder e integrante | 0 (ya reflejado) |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-004, Media) − 5 (H-030, Media) = 82 |
| Organización y arquitectura de información | 15 % | 80 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 (H-007, Alta) − 2 (H-036, Baja) = 80 |
| Consistencia del sistema de diseño | 15 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-021, Media) − 5 (H-037, Media) = 82 |
| Funcionalidad | 10 % | 90 | Base 90: Las seis pantallas cargan con jefe; los diálogos de alta y edición de Maestras, Áreas, Procesos y Solicitantes abren (4–7 campos, 440 px) sin violaciones de axe. Guardar, desactivar y validar no se probaron. |
| Aprovechamiento del espacio | 10 % | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-012, Baja) = 90 |
| Accesibilidad | 5 % | 86 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) − 2 (H-033, Baja) = 86 |
| Rendimiento | 5 % | 100 | Base 100: Lighthouse producción de Maestras: 100, LCP 191 ms, CLS 0. |
| **Total ponderado** | 100 % | **86,4** | |

## No evaluado, con motivo

- Alta de documentos de cierre con guía adjunta; crear solicitante y área anidados; validación del código `A-Z0-9_`.

## Veredicto y siguiente paso

No aprobado: 86,4 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-007: Que las rutas transversales muestren su propio contexto (Cuenta, Gobierno, Administración) en lugar de heredar la última app. Afecta la regla de la sección 8 del encargo (indicadores de contexto).
1. H-004: Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación.
1. H-021: Aplicar `RowActions` de forma uniforme (una acción principal y el resto en «…»); pendiente BL-029.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
