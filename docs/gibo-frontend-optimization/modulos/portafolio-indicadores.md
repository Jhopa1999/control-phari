# M12 · Portafolio, Indicadores y Proyectos

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 23. `/seguimiento/portafolio` (Portafolio)<br>24. `/seguimiento/portafolio/[id]` (Detalle de la iniciativa)<br>25. `/demanda/resumen` (Indicadores)<br>30. `/seguimiento/proyectos` (Proyectos (placeholder)) |
| Nota inicial (rúbrica de la sección 16) | **88,2 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 88,2 < 95 |
| Hallazgos | H-005 (Alta), H-004 (Media), H-023 (Media), H-037 (Media), H-032 (Baja), H-035 (Baja), H-036 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-seguimiento_portafolio](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_portafolio.webp)
- [EV-VIS-jefe-seguimiento_portafolio_id](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_portafolio_id.webp)
- [EV-VIS-jefe-demanda_resumen](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_resumen.webp)
- [EV-VIS-jefe-seguimiento_proyectos](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_proyectos.webp)
- [EV-FLU-11-bloqueo-visible-jefe](../evidencias/antes/flujos/EV-FLU-11-bloqueo-visible-jefe.webp)
- [EV-LH-portafolio](../evidencias/antes/lighthouse/EV-LH-portafolio.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Portafolio: tira de cuatro alertas, filtros, 12 filas de 71 px con barra de avance, entrega con estado en dos líneas; muestra «Vencido hace 5 días» y un proyecto «Bloqueada» con el motivo (H-023).
- Indicadores: 84 % de la vista; presenta «No aplica» con motivo en lugar de cero, según el texto de la pantalla; periodo por defecto 01/12/2026–01/01/2027. «Tiempo de evaluación inicial 0 días (mediana)» con 17 decisiones del mismo día: es el dato de prueba.
- Indicadores no usa gráficos: son tarjetas y una tabla; la ausencia de visualizaciones no se juzga sin definir qué debe mostrar.
- Proyectos es un placeholder (H-035). El administrador abre Portafolio y Proyectos aunque no los tiene (H-004).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-005](../08-matriz-de-hallazgos.md#h-005) | Alta | Accesibilidad | Mi trabajo, Actividades recurrentes y Portafolio | −10 |
| [H-004](../08-matriz-de-hallazgos.md#h-004) | Media | Experiencia de usuario | Siete pantallas que el administrador abre aunque no están en su menú | −5 |
| [H-023](../08-matriz-de-hallazgos.md#h-023) | Media | Calidad visual | Portafolio: textos truncados con espacio libre | −5 |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |
| [H-035](../08-matriz-de-hallazgos.md#h-035) | Baja | Arquitectura de información | Proyectos (`/seguimiento/proyectos`) | −2 |
| [H-036](../08-matriz-de-hallazgos.md#h-036) | Baja | Arquitectura de información | Dos URL para una pantalla | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-023, Media) = 87 |
| Experiencia de usuario | 20 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-004, Media) = 87 |
| Organización y arquitectura de información | 15 % | 88 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-035, Baja) − 2 (H-036, Baja) = 88 |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-037, Media) = 87 |
| Funcionalidad | 10 % | 90 | Base 90: Portafolio, su ficha e Indicadores cargan con jefe, líder e integrante sin errores; el bloqueo se ve en el proyecto (paso 11, comprobación débil). Sin filtros ni escritura probados. |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 78 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 10 (H-005, Alta) − 2 (H-032, Baja) = 78 |
| Rendimiento | 5 % | 100 | Base 100: Lighthouse producción de Portafolio: 100, CLS 0,034; la traza de Indicadores no tiene tareas de más de 50 ms (máximo 24 ms). |
| **Total ponderado** | 100 % | **88,2** | |

## No evaluado, con motivo

- Filtros múltiples y «Incluir pendientes de decisión»: no se accionaron.
- Cronograma o Gantt: no existe en el producto y no se crea sin autorización.

## Veredicto y siguiente paso

No aprobado: 88,2 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-005: Que el `aria-label` empiece por el texto visible («Vencidas, 0. Ir al grupo»). Corrección de texto, sin cambio visual.
1. H-004: Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación.
1. H-023: Repartir el ancho: más para el título, menos para «Entrega»; `line-clamp-2` en el título.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
