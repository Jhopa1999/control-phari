# M18 · Equipo y permisos

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 37. `/gobierno/equipo` (Equipo y permisos) |
| Nota inicial (rúbrica de la sección 16) | **89,3 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: error crítico abierto (H-002) |
| Hallazgos | H-002 (Crítica), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-gobierno_equipo](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-gobierno_equipo.webp)
- [EV-PER-lider_menu](../evidencias/antes/permisos/EV-PER-lider_menu.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- La pantalla es clara: 15 usuarios con identificador y estado, filas de 41 px, «Nuevo usuario» y «Asignar rol» como acciones principales y «Roles asignados (21)» plegado.
- Defecto crítico de permisos en la API: el líder crea usuarios (H-002). El módulo no se aprueba.
- «Exigir cambio a todos» está junto al título; no se verificó que pida confirmación.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-002](../08-matriz-de-hallazgos.md#h-002) | Crítica | Funcionalidad y permisos | Equipo y permisos (API `POST /users`) | −20 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 10 % | 70 | Base 90: La lista de 15 usuarios y los roles asignados cargan con el jefe; «Nuevo usuario» abre un panel de 440×297 px con 2 campos. Crear, asignar rol, reenviar invitación y exigir cambio no se probaron por la interfaz. − 20 (H-002, Crítica) = 70 |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **89,3** | |

## No evaluado, con motivo

- Confirmación de acciones masivas, jerarquía de roles asignables y la invitación por correo.

## Veredicto y siguiente paso

No aprobado: error crítico abierto (H-002).

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-002: Es una decisión de seguridad que el encargo no permite tomar aquí (restricción: no modificar permisos). Confirmar con el propietario del producto si el líder debe crear usuarios; si no, añadir `@Roles(RoleCode.JEFE_AREA)` al método con una prueba Jest. Limpiar los 4 usuarios `auditoria.l.*` que dejó la prueba en el entorno aislado.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
