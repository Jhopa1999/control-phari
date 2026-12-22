# M22 · Asistente del portal

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 9. `/asistente` (Asistente: historial)<br>10. `/asistente/nueva` (Asistente: conversación nueva)<br>11. `/asistente/[id]` (Asistente: conversación) |
| Nota inicial (rúbrica de la sección 16) | **87,6 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 87,6 < 95 |
| Hallazgos | H-032 (Baja), H-040 (Baja) |

## Evidencia revisada

- Sin capturas curadas: el módulo no se pudo evaluar (ver «No evaluado»).

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- `/asistente` y `/asistente/nueva` cargan con los cuatro roles (95 % de la vista, H1 de 14 px) sin errores de consola.
- Todo lo demás (streaming, adjuntos, propuestas de acción, modo simulado) depende de la configuración de IA, que no existe aquí.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |
| [H-040](../08-matriz-de-hallazgos.md#h-040) | Baja | Arquitectura frontend (fuera de la rúbrica) | Componentes duplicados Asistente/Chat | 0 (ya reflejado) |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 20 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Organización y arquitectura de información | 15 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Consistencia del sistema de diseño | 15 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Funcionalidad | 10 % | 85 | Base 85: No evaluable en gran parte: el asistente no está configurado en el entorno aislado y no hay conversaciones; `/asistente/[id]` no se pudo medir. |
| Aprovechamiento del espacio | 10 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **87,6** | |

## No evaluado, con motivo

- `/asistente/[id]`, el panel del shell, el envío de mensajes, adjuntos, fuentes y propuestas de acción: no hay IA configurada ni conversaciones. No se declara aprobación ni error.

## Veredicto y siguiente paso

No aprobado: 87,6 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
