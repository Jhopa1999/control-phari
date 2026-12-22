# M13 · Bitácora y Reporte semanal

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 26. `/seguimiento/bitacora` (Bitácora)<br>27. `/seguimiento/semanal` (Reporte semanal)<br>48. `/seguimiento/novedades` (Novedades, retirada) |
| Nota inicial (rúbrica de la sección 16) | **89,1 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: error crítico abierto (H-001) |
| Hallazgos | H-001 (Crítica), H-004 (Media), H-012 (Baja), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-seguimiento_bitacora](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_bitacora.webp)
- [EV-VIS-jefe-seguimiento_semanal](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_semanal.webp)
- [EV-FLU-23-bitacora-diario](../evidencias/antes/flujos/EV-FLU-23-bitacora-diario.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- La pestaña «Mis diarios» tiene un error crítico de ARIA (H-001), por lo que el módulo no se aprueba.
- Con el jefe sin diarios, la pantalla es filtros más estado vacío (37 % de la vista, H-012). «Más filtros» se pulsó y no abrió `dialog` ni panel: no se midió.
- «Nuevo diario» abre un panel de 440×430 px con 4 campos y 0 violaciones de axe.
- El reporte semanal ocupa el 82 % de la vista; con el administrador recibe 2 errores 403 de `weekly-reports` (H-004).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-001](../08-matriz-de-hallazgos.md#h-001) | Crítica | Accesibilidad | Bitácora (`/seguimiento/bitacora`; `/seguimiento/novedades` redirige a ella) | −20 |
| [H-004](../08-matriz-de-hallazgos.md#h-004) | Media | Experiencia de usuario | Siete pantallas que el administrador abre aunque no están en su menú | −5 |
| [H-012](../08-matriz-de-hallazgos.md#h-012) | Baja | Aprovechamiento del espacio | Pantallas con poca ocupación a 1440×900 (jefe) | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 (H-004, Media) = 87 |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 10 % | 90 | Base 90: Registrar un diario con la interfaz (paso 23). El reporte semanal, el historial de versiones y las sugerencias no se probaron. |
| Aprovechamiento del espacio | 10 % | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-012, Baja) = 90 |
| Accesibilidad | 5 % | 68 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 20 (H-001, Crítica) − 2 (H-032, Baja) = 68 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **89,1** | |

## No evaluado, con motivo

- Pestaña «Equipo» (cobertura persona × día), detalle del diario, sugerencias de IA, versiones y alta del reporte semanal.

## Veredicto y siguiente paso

No aprobado: error crítico abierto (H-001).

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-001: Montar el contenido de la pestaña inactiva con `forceMount` o no emitir `aria-controls` hacia un panel que no está en el DOM; repetir axe en la pantalla.
1. H-004: Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación.
1. H-012: Volver a medir con datos de volumen realista antes de actuar. Si se confirma, acercar la tarjeta de estado vacío al encabezado y reducir su alto.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
