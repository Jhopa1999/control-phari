# M02 · Workspace y estructura global (menú, barra superior, errores)

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 1. `/` (Raíz)<br>7. `/aplicaciones` (Inicio del workspace) |
| Nota inicial (rúbrica de la sección 16) | **87,3 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 87,3 < 95 |
| Hallazgos | H-007 (Alta), H-010 (Media), H-011 (Media), H-038 (Media), H-041 (Media), H-016 (Baja), H-031 (Baja), H-032 (Baja), H-034 (Baja), H-042 (Baja), H-043 (Baja) |

## Evidencia revisada

- [EV-PER-jefe_menu](../evidencias/antes/permisos/EV-PER-jefe_menu.webp)
- [EV-PER-lider_menu](../evidencias/antes/permisos/EV-PER-lider_menu.webp)
- [EV-PER-integrante_menu](../evidencias/antes/permisos/EV-PER-integrante_menu.webp)
- [EV-PER-admin_menu](../evidencias/antes/permisos/EV-PER-admin_menu.webp)
- [EV-VIS-jefe-aplicaciones](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-aplicaciones.webp)
- [EV-VIS-jefe-tableta-inicio](../evidencias/antes/auditoria-visual/tableta-movil/EV-VIS-jefe-tableta-inicio.webp)
- [EV-VIS-jefe-movil-inicio](../evidencias/antes/auditoria-visual/tableta-movil/EV-VIS-jefe-movil-inicio.webp)
- [EV-VIS-jefe-oscuro-inicio](../evidencias/antes/auditoria-visual/oscuro/EV-VIS-jefe-oscuro-inicio.webp)
- [EV-VIS-jefe-zoom-z150-demanda_solicitudes](../evidencias/antes/auditoria-visual/zoom/EV-VIS-jefe-zoom-z150-demanda_solicitudes.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Medidas del shell a 1440×900: menú de 240 px, encabezado global de 56 px, H1 de 20 px, área principal de 1200 px. 0 desbordamientos horizontales en 598 mediciones, incluidos 375 px y zoom del 150 % (viewport CSS 960×600); a 80, 100, 125 y 150 % sin elementos fuera de la vista.
- En móvil el menú se colapsa (ancho 0) y las tablas pasan a tarjetas. En tableta (768×1024) `/inicio` y `/activos/capacidad` se capturaron sin desbordamiento.
- El menú recorta contenido a 900 px de alto (H-010) y el indicador de contexto depende del historial (H-007). A 2560×1440 el contenido queda con 280 px de margen por lado (H-011).
- Los modos claro y oscuro se midieron en 47 rutas: axe no reportó `color-contrast` en ninguna.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-007](../08-matriz-de-hallazgos.md#h-007) | Alta | Arquitectura de información | Indicador de contexto de la barra superior («Workspace › …») | −10 |
| [H-010](../08-matriz-de-hallazgos.md#h-010) | Media | Arquitectura de información | Menú lateral a 1440×900 | −5 |
| [H-011](../08-matriz-de-hallazgos.md#h-011) | Media | Aprovechamiento del espacio | Resolución 2560×1440 | −5 |
| [H-038](../08-matriz-de-hallazgos.md#h-038) | Media | Sistema de diseño | Tokens: valores arbitrarios fuera de escala | −5 |
| [H-041](../08-matriz-de-hallazgos.md#h-041) | Media | Arquitectura frontend (fuera de la rúbrica) | Datos sin caché compartida | 0 (ya reflejado) |
| [H-016](../08-matriz-de-hallazgos.md#h-016) | Baja | Rendimiento | Peticiones duplicadas del shell (modo desarrollo) | −2 |
| [H-031](../08-matriz-de-hallazgos.md#h-031) | Baja | Sistema de diseño | Texto de 11 px | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |
| [H-034](../08-matriz-de-hallazgos.md#h-034) | Baja | Rendimiento | Logotipo del menú | −2 |
| [H-042](../08-matriz-de-hallazgos.md#h-042) | Baja | Arquitectura frontend (fuera de la rúbrica) | Código sin uso | 0 (ya reflejado) |
| [H-043](../08-matriz-de-hallazgos.md#h-043) | Baja | Arquitectura frontend (fuera de la rúbrica) | Documentación del menú | 0 (ya reflejado) |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 77 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 (H-007, Alta) − 5 (H-010, Media) = 77 |
| Consistencia del sistema de diseño | 15 % | 85 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-031, Baja) − 5 (H-038, Media) = 85 |
| Funcionalidad | 10 % | 90 | Base 90: Menú y barra cargan en las 598 mediciones sin excepciones; se comprobó la visibilidad del menú por rol (jefe, líder e integrante coinciden con el servidor). Error de ruta, 404 y error global no se provocaron. |
| Aprovechamiento del espacio | 10 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-011, Media) = 87 |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 81 | Base 85: Sin medición propia del shell; el logotipo dispara la advertencia de LCP (H-034). − 2 (H-016, Baja) − 2 (H-034, Baja) = 81 |
| **Total ponderado** | 100 % | **87,3** | |

## No evaluado, con motivo

- `error.tsx`, `global-error.tsx`, `not-found.tsx`, `RouteGuard` en modo `jwt` y sesión expirada: no se provocaron.
- Teclado: orden de tabulación, foco visible y atajo `Ctrl+K` no se probaron. `e2e/accessibility.spec.ts` existe pero no se ejecutó en esta fase.
- Playwright MCP y Chrome DevTools MCP no estuvieron disponibles; todo se hizo con scripts de Playwright y CDP.

## Veredicto y siguiente paso

No aprobado: 87,3 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-007: Que las rutas transversales muestren su propio contexto (Cuenta, Gobierno, Administración) en lugar de heredar la última app. Afecta la regla de la sección 8 del encargo (indicadores de contexto).
1. H-010: Plegar por defecto los grupos de las apps que no están activas (la sección «Workspace» ya es plegable) o comprimir el paso vertical entre ítems.
1. H-011: Revisar el ancho máximo de `PageLayout` `fluid` (1760 px) y el uso de listados en dos columnas o columnas adicionales a partir de 1800 px (`min-[1800px]` ya se usa 5 veces).

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
