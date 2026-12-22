# M11 · Capacidad

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 22. `/activos/capacidad` (Capacidad) |
| Nota inicial (rúbrica de la sección 16) | **89,3 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 89,3 < 95 |
| Hallazgos | H-008 (Alta), H-011 (Media), H-024 (Media), H-037 (Media), H-039 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-activos_capacidad](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_capacidad.webp)
- [EV-VIS-lider-activos_capacidad](../evidencias/antes/auditoria-visual/roles/EV-VIS-lider-activos_capacidad.webp)
- [EV-VIS-jefe-1280x720-activos_capacidad](../evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-1280x720-activos_capacidad.webp)
- [EV-VIS-jefe-2560x1440-activos_capacidad](../evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-2560x1440-activos_capacidad.webp)
- [EV-VIS-jefe-tableta-activos_capacidad](../evidencias/antes/auditoria-visual/tableta-movil/EV-VIS-jefe-tableta-activos_capacidad.webp)
- [EV-VIS-jefe-oscuro-activos_capacidad](../evidencias/antes/auditoria-visual/oscuro/EV-VIS-jefe-oscuro-activos_capacidad.webp)
- [EV-FLU-15-capacidad](../evidencias/antes/flujos/EV-FLU-15-capacidad.webp)
- [EV-LH-capacidad](../evidencias/antes/lighthouse/EV-LH-capacidad.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Cuatro vistas (Semanal, Mi semana, Horarios, Mensual). La semanal combina cuatro indicadores clicables, un aviso, selector de semana, la matriz de 13 personas × 6 semanas con leyenda, y las alertas; 2236 px (H-024).
- Es la única pantalla con rendimiento por debajo de 90 (H-008).
- El botón de 88 px que reporta el detector coincide con la altura de fila de la matriz (unos 89 px): cada celda es clicable y abre el detalle de la semana; no es un botón mal dimensionado.
- Con 1280×720 y 2560×1440 la composición se mantiene sin desbordamiento (H-011 aplica a 2560).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-008](../08-matriz-de-hallazgos.md#h-008) | Alta | Rendimiento | Capacidad (`/activos/capacidad`) | 0 (ya reflejado) |
| [H-011](../08-matriz-de-hallazgos.md#h-011) | Media | Aprovechamiento del espacio | Resolución 2560×1440 | −5 |
| [H-024](../08-matriz-de-hallazgos.md#h-024) | Media | Aprovechamiento del espacio | Capacidad: matriz semanal | −5 |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-039](../08-matriz-de-hallazgos.md#h-039) | Media | Arquitectura frontend (fuera de la rúbrica) | Vistas de más de 1000 líneas | 0 (ya reflejado) |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-037, Media) = 87 |
| Funcionalidad | 10 % | 90 | Base 90: La matriz semanal carga con jefe, líder, integrante y administrador; el paso 15 es una comprobación débil (el nombre ya estaba por los datos) y no se probó asignar ni definir horarios. |
| Aprovechamiento del espacio | 10 % | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-011, Media) − 5 (H-024, Media) = 82 |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 80 | Base 80: Lighthouse producción: 80 (80/80/80), CLS 0,479; 8659 nodos DOM. |
| **Total ponderado** | 100 % | **89,3** | |

## No evaluado, con motivo

- Asignación, disponibilidad, excepción y horario (diálogos): el ejecutor solo los abre y no los localizó.
- Semántica de la matriz para lector de pantalla.

## Veredicto y siguiente paso

No aprobado: 89,3 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-011: Revisar el ancho máximo de `PageLayout` `fluid` (1760 px) y el uso de listados en dos columnas o columnas adicionales a partir de 1800 px (`min-[1800px]` ya se usa 5 veces).
1. H-024: Mostrar el chip solo cuando cambia de estado respecto a «Holgura», agrupar las personas con plantilla por defecto y revisar `role=grid`/`table` de la matriz.
1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
