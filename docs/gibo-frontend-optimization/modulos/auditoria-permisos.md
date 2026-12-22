# M17 · Auditoría y Mis permisos

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 35. `/gobierno/auditoria` (Auditoría)<br>36. `/gobierno/mis-permisos` (Mis permisos) |
| Nota inicial (rúbrica de la sección 16) | **87,8 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 87,8 < 95 |
| Hallazgos | H-004 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-PER-admin__gobierno_mis_permisos](../evidencias/antes/permisos/EV-PER-admin__gobierno_mis_permisos.webp)
- [EV-LH-auditoria](../evidencias/antes/lighthouse/EV-LH-auditoria.webp)
- [EV-VIS-jefe-gobierno_auditoria](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-gobierno_auditoria.webp)
- [EV-VIS-jefe-gobierno_mis_permisos](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-gobierno_mis_permisos.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Auditoría: tabla de 25 filas de 32 px con filtros de Objeto, Acción y Código, 100 % de la vista. Trazas: tarea máxima de 32 ms, 2576 nodos DOM.
- Mis permisos: 3 tablas de 32 px y 2375 px de alto con las 20 capacidades.
- El administrador abre Mis permisos aunque no está en su menú (H-004).
- Las capturas de estas dos pantallas no fueron revisadas una a una: la nota visual se apoya en métricas.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-004](../08-matriz-de-hallazgos.md#h-004) | Media | Experiencia de usuario | Siete pantallas que el administrador abre aunque no están en su menú | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 20 % | 83 | Base 88: la captura no se revisó una a una, solo las métricas − 5 (H-004, Media) = 83 |
| Organización y arquitectura de información | 15 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Consistencia del sistema de diseño | 15 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Funcionalidad | 10 % | 90 | Base 90: Ambas cargan con jefe, líder e integrante (alcance propio) sin errores; el integrante pudo leer la auditoría por la API (200, esperado 200 o 403). «Ver cambio» no se probó. |
| Aprovechamiento del espacio | 10 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 100 | Base 100: Lighthouse producción de Auditoría: 100, LCP 438 ms, CLS 0,023; Mis permisos sin medir. |
| **Total ponderado** | 100 % | **87,8** | |

## No evaluado, con motivo

- Texto de Mis permisos para el administrador; diálogo «Ver cambio»; nombres legibles en lugar de códigos (pendiente BL-028).

## Veredicto y siguiente paso

No aprobado: 87,8 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-004: Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
