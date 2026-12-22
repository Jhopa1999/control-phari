# M14 · Reuniones y compromisos

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 28. `/seguimiento/reuniones` (Reuniones y compromisos)<br>47. `/seguimiento/compromisos` (Compromisos, ruta antigua) |
| Nota inicial (rúbrica de la sección 16) | **89,2 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 89,2 < 95 |
| Hallazgos | H-037 (Media), H-039 (Media), H-045 (Media), H-031 (Baja), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-seguimiento_reuniones](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_reuniones.webp)
- [EV-VIS-dialogo-seguimiento_reuniones-dlg1](../evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-seguimiento_reuniones-dlg1.webp)
- [EV-VIS-dialogo-seguimiento_reuniones-dlg2](../evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-seguimiento_reuniones-dlg2.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Maestro-detalle claro: lista de 6 actas con estado (Abierta/Cerrada), detalle con participantes, responsable, horario, agenda, decisiones y compromisos, y acciones («Descargar acta», «Editar acta», «Cerrar acta», «Eliminar» en rojo).
- Los formularios «Nueva acta» y «Editar acta» son los más largos del producto (H-045).
- Texto de 11 px en la pantalla (H-031).
- `/seguimiento/compromisos` redirige a la pestaña de compromisos con los cuatro roles (verificado).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-039](../08-matriz-de-hallazgos.md#h-039) | Media | Arquitectura frontend (fuera de la rúbrica) | Vistas de más de 1000 líneas | 0 (ya reflejado) |
| [H-045](../08-matriz-de-hallazgos.md#h-045) | Media | Experiencia de usuario | Reuniones: formulario «Nueva acta» y «Editar acta» | −5 |
| [H-031](../08-matriz-de-hallazgos.md#h-031) | Baja | Sistema de diseño | Texto de 11 px | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-045, Media) = 87 |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 85 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-031, Baja) − 5 (H-037, Media) = 85 |
| Funcionalidad | 10 % | 90 | Base 90: Cargan Actas, Compromisos y Mis compromisos con jefe, líder e integrante; no se probó crear, cerrar, enviar acta ni registrar duración (sin SMTP). |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **89,2** | |

## No evaluado, con motivo

- Acta con IA, envío por correo, registrar duración y bloquear compromiso.

## Veredicto y siguiente paso

No aprobado: 89,2 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.
1. H-045: Agrupar en secciones con navegación interna (regla de formularios largos del sistema de diseño) y mover a un segundo paso lo opcional.
1. H-031: Subir a 12 px, el mínimo de la escala.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
