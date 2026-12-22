# M03 · Inicio (Panel del área)

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 13. `/inicio` (Panel del área) |
| Nota inicial (rúbrica de la sección 16) | **91,3 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 91,3 < 95 |
| Hallazgos | H-037 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-inicio](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-inicio.webp)
- [EV-VIS-jefe-oscuro-inicio](../evidencias/antes/auditoria-visual/oscuro/EV-VIS-jefe-oscuro-inicio.webp)
- [EV-VIS-jefe-tableta-inicio](../evidencias/antes/auditoria-visual/tableta-movil/EV-VIS-jefe-tableta-inicio.webp)
- [EV-VIS-jefe-movil-inicio](../evidencias/antes/auditoria-visual/tableta-movil/EV-VIS-jefe-movil-inicio.webp)
- [EV-LH-inicio](../evidencias/antes/lighthouse/EV-LH-inicio.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- A 1440×900 ocupa el 97 % de la vista sin desplazamiento: dos filas de indicadores clicables («Pendientes de triage 3», «Tareas vencidas 4»…) y dos tablas con distribución por estado y por prioridad. Filas de 32 px.
- Los ceros están plegados («Sin solicitudes (3)») y la prioridad usa chips con etiqueta, no solo color.
- Lighthouse: rendimiento, accesibilidad, buenas prácticas y SEO 100; traza sin tareas de más de 50 ms (máximo 15 ms), 2295 nodos DOM.
- Sin hallazgos propios; recibe los globales (H-010, H-032, H-037).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-037, Media) = 87 |
| Funcionalidad | 10 % | 90 | Base 90: Carga con jefe, líder e integrante sin errores de consola; con el administrador muestra el aviso de sin acceso. Los clics en «Requiere tu atención» no se probaron. |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 100 | Base 100: Lighthouse producción: 100 (3 corridas), LCP 185 ms, CLS 0. |
| **Total ponderado** | 100 % | **91,3** | |

## No evaluado, con motivo

- Con datos reales de volumen: el Panel tiene 20 solicitudes de prueba.

## Veredicto y siguiente paso

No aprobado: 91,3 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
