# M06 · Solicitudes (bandeja y ficha)

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 16. `/demanda/solicitudes` (Solicitudes)<br>17. `/demanda/solicitudes/[id]` (Detalle de la solicitud (ficha)) |
| Nota inicial (rúbrica de la sección 16) | **88,8 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 88,8 < 95 |
| Hallazgos | H-004 (Media), H-011 (Media), H-014 (Media), H-027 (Media), H-028 (Media), H-037 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-demanda_solicitudes](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_solicitudes.webp)
- [EV-VIS-jefe-demanda_solicitudes_id](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_solicitudes_id.webp)
- [EV-VIS-integrante-demanda_solicitudes](../evidencias/antes/auditoria-visual/roles/EV-VIS-integrante-demanda_solicitudes.webp)
- [EV-VIS-dialogo-demanda_solicitudes-dlg1](../evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-demanda_solicitudes-dlg1.webp)
- [EV-VIS-jefe-1280x720-demanda_solicitudes](../evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-1280x720-demanda_solicitudes.webp)
- [EV-VIS-jefe-2560x1440-demanda_solicitudes](../evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-2560x1440-demanda_solicitudes.webp)
- [EV-VIS-jefe-zoom-z80-demanda_solicitudes](../evidencias/antes/auditoria-visual/zoom/EV-VIS-jefe-zoom-z80-demanda_solicitudes.webp)
- [EV-VIS-jefe-movil-demanda_solicitudes](../evidencias/antes/auditoria-visual/tableta-movil/EV-VIS-jefe-movil-demanda_solicitudes.webp)
- [EV-FLU-01-registrar-solicitud](../evidencias/antes/flujos/EV-FLU-01-registrar-solicitud.webp)
- [EV-FLU-19-cierre-solicitar](../evidencias/antes/flujos/EV-FLU-19-cierre-solicitar.webp)
- [EV-PER-ajeno_detalle_solicitud](../evidencias/antes/permisos/EV-PER-ajeno_detalle_solicitud.webp)
- [EV-LH-solicitudes](../evidencias/antes/lighthouse/EV-LH-solicitudes.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- La bandeja es la pantalla más completa del conjunto: filtros de Estado, Proceso y Prioridad, 20 filas de 40 px, código con `IdChip`, prioridad con puntaje y banda, paginación de 25. «Nueva solicitud» abre un diálogo de 720×842 px con 6 campos y 0 violaciones de axe.
- Alcance verificado: el integrante ve 21 de 25 solicitudes, una persona sin acceso recibe 404 y «No se encontró la solicitud» (EV-PER-ajeno_detalle_solicitud).
- La ficha mide 3114 px y deja un hueco en la columna izquierda (H-027); con el integrante deja 8 errores 403 en consola (H-014).
- A 1280×720 y 1366×768 el contenido ocupa el 100 % con desplazamiento; a 2560×1440 deja 280 px de margen por lado (H-011).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-004](../08-matriz-de-hallazgos.md#h-004) | Media | Experiencia de usuario | Siete pantallas que el administrador abre aunque no están en su menú | −5 |
| [H-011](../08-matriz-de-hallazgos.md#h-011) | Media | Aprovechamiento del espacio | Resolución 2560×1440 | −5 |
| [H-014](../08-matriz-de-hallazgos.md#h-014) | Media | Funcionalidad y permisos | Peticiones que el rol no puede satisfacer | −5 |
| [H-027](../08-matriz-de-hallazgos.md#h-027) | Media | Aprovechamiento del espacio | Ficha de la solicitud (`/demanda/solicitudes/[id]`) | −5 |
| [H-028](../08-matriz-de-hallazgos.md#h-028) | Media | Funcionalidad y permisos | Cierre: carga de documentos desde la interfaz | 0 (ya reflejado) |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-004, Media) = 87 |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-037, Media) = 87 |
| Funcionalidad | 10 % | 85 | Base 90: Registrar solicitud (paso 1), solicitar el cierre (19) y reenviar se hicieron por la interfaz; la carga de documentos de cierre desde la ficha no se completó (paso 17, H-028). − 5 (H-014, Media) = 85 |
| Aprovechamiento del espacio | 10 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-011, Media) − 5 (H-027, Media) = 82 |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 100 | Base 100: Lighthouse producción de la bandeja: 100, LCP 434 ms, CLS 0,037; la ficha no se midió. |
| **Total ponderado** | 100 % | **88,8** | |

## No evaluado, con motivo

- Carga de archivos (sin S3) y envío por correo.
- Editar, devolver y reenviar a triage; solicitante y área anidados.
- Flujos de rechazo y devolución.

## Veredicto y siguiente paso

No aprobado: 88,8 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-004: Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación.
1. H-011: Revisar el ancho máximo de `PageLayout` `fluid` (1760 px) y el uso de listados en dos columnas o columnas adicionales a partir de 1800 px (`min-[1800px]` ya se usa 5 veces).
1. H-014: Condicionar las peticiones a las capacidades de `/me/permissions` que ya conoce el cliente.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
