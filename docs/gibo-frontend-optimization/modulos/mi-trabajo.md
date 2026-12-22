# M04 · Mi trabajo (y detalle de tarea)

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 14. `/mi-trabajo` (Mi trabajo)<br>29. `/seguimiento/tareas` (Detalle de la tarea (`?taskId=`)) |
| Nota inicial (rúbrica de la sección 16) | **87,4 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 87,4 < 95 |
| Hallazgos | H-003 (Alta), H-005 (Alta), H-006 (Alta), H-007 (Alta), H-009 (Media), H-037 (Media), H-012 (Baja), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-mi_trabajo](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-mi_trabajo.webp)
- [EV-VIS-integrante-mi_trabajo](../evidencias/antes/auditoria-visual/roles/EV-VIS-integrante-mi_trabajo.webp)
- [EV-VIS-lider-mi_trabajo](../evidencias/antes/auditoria-visual/roles/EV-VIS-lider-mi_trabajo.webp)
- [EV-VIS-admin-mi_trabajo](../evidencias/antes/auditoria-visual/roles/EV-VIS-admin-mi_trabajo.webp)
- [EV-FLU-09-tarea-empezar](../evidencias/antes/flujos/EV-FLU-09-tarea-empezar.webp)
- [EV-FLU-10-tarea-bloquear](../evidencias/antes/flujos/EV-FLU-10-tarea-bloquear.webp)
- [EV-FLU-12-tarea-desbloquear](../evidencias/antes/flujos/EV-FLU-12-tarea-desbloquear.webp)
- [EV-FLU-13-tarea-revision](../evidencias/antes/flujos/EV-FLU-13-tarea-revision.webp)
- [EV-FLU-14-tarea-aceptar](../evidencias/antes/flujos/EV-FLU-14-tarea-aceptar.webp)
- [EV-LH-mi-trabajo](../evidencias/antes/lighthouse/EV-LH-mi-trabajo.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Con el integrante, axe reporta 22 nodos de `label-content-name-mismatch` y 9 de `target-size` en `/mi-trabajo` (y en `/seguimiento/tareas`, que redirige) (H-005, H-006).
- Con el administrador la pantalla muestra el 403 de la API en bruto (H-003).
- Con el jefe, sin tareas asignadas, muestra una tarjeta de estado vacío de unos 164 px y dos colas plegadas («Por aprobar 2», «Documentos de cierre pendientes 18»): 42 % de la vista (H-012).
- `/seguimiento/tareas` sin `taskId` redirige a `/mi-trabajo` con los cuatro roles (verificado); el panel lateral de detalle de tarea no se midió.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-003](../08-matriz-de-hallazgos.md#h-003) | Alta | Experiencia de usuario | Mi trabajo con rol Administrador (`/mi-trabajo`) | −10 |
| [H-005](../08-matriz-de-hallazgos.md#h-005) | Alta | Accesibilidad | Mi trabajo, Actividades recurrentes y Portafolio | −10 |
| [H-006](../08-matriz-de-hallazgos.md#h-006) | Alta | Accesibilidad | Mi trabajo con integrante (`/mi-trabajo`) | −10 |
| [H-007](../08-matriz-de-hallazgos.md#h-007) | Alta | Arquitectura de información | Indicador de contexto de la barra superior («Workspace › …») | −10 |
| [H-009](../08-matriz-de-hallazgos.md#h-009) | Media | Rendimiento | Mi trabajo y Planificación | 0 (ya reflejado) |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-012](../08-matriz-de-hallazgos.md#h-012) | Baja | Aprovechamiento del espacio | Pantallas con poca ocupación a 1440×900 (jefe) | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 (H-003, Alta) = 82 |
| Organización y arquitectura de información | 15 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 (H-007, Alta) = 82 |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-037, Media) = 87 |
| Funcionalidad | 10 % | 100 | Base 100: Flujo con la interfaz: empezar tarea (paso 9), bloquear con motivo (10), desbloquear (12), enviar a revisión con evidencia (13) y aceptar en «Por aprobar» (14), todos OK. |
| Aprovechamiento del espacio | 10 % | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-012, Baja) = 90 |
| Accesibilidad | 5 % | 68 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 10 (H-005, Alta) − 10 (H-006, Alta) − 2 (H-032, Baja) = 68 |
| Rendimiento | 5 % | 97 | Base 97: Lighthouse producción: 97 (94/97/97), CLS 0,101. |
| **Total ponderado** | 100 % | **87,4** | |

## No evaluado, con motivo

- Tablero de 5 columnas, aprobación en lote y completar ocurrencia: no se probaron.
- Panel lateral de detalle de tarea (`?taskId=`) y la ruta `/seguimiento/tareas` con `taskId`: no medidos.
- Devolver una tarea: no se recorrió.

## Veredicto y siguiente paso

No aprobado: 87,4 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-003: Usar el mismo estado de «sin acceso» (`ModuleGate`/`NoAccessNotice`) que ya usan otras rutas cuando el rol no tiene el módulo, y no pedir los datos.
1. H-005: Que el `aria-label` empiece por el texto visible («Vencidas, 0. Ir al grupo»). Corrección de texto, sin cambio visual.
1. H-006: Subir el alto mínimo del enlace o separar los vecinos hasta cumplir 24 px. El estándar del proyecto ya fija 44 px en móvil.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
