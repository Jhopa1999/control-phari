# M21 · Chat

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 12. `/chat` (Chat de GIBO) |
| Nota inicial (rúbrica de la sección 16) | **92 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 92,0 < 95 |
| Hallazgos | H-031 (Baja), H-032 (Baja), H-040 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-chat](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-chat.webp)
- [EV-FLU-21-chat-enviar](../evidencias/antes/flujos/EV-FLU-21-chat-enviar.webp)
- [EV-FLU-22-chat-recibir](../evidencias/antes/flujos/EV-FLU-22-chat-recibir.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Pantalla completa propia: lista de conversaciones con pestañas (Todas, Directos, Grupos, Canales), buscador, contador de no leídos y panel central vacío con «Nueva conversación». 97 % de la vista, H1 de 16 px.
- La barra lateral se reduce a «Chat» y «Workspace» (menú de la app).
- Texto de 11 px (H-031). Hay un mensaje de lista «Mensaje eliminado» con 2 no leídos: dato de prueba.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-031](../08-matriz-de-hallazgos.md#h-031) | Baja | Sistema de diseño | Texto de 11 px | −2 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |
| [H-040](../08-matriz-de-hallazgos.md#h-040) | Baja | Arquitectura frontend (fuera de la rúbrica) | Componentes duplicados Asistente/Chat | 0 (ya reflejado) |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 20 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 15 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 15 % | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 (H-031, Baja) = 90 |
| Funcionalidad | 10 % | 100 | Base 100: Enviar un mensaje a una persona (paso 21) y verlo recibido (22) con la interfaz. |
| Aprovechamiento del espacio | 10 % | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **92** | |

## No evaluado, con motivo

- Hilo, menciones, canales públicos y privados, archivar, banner de conexión y el teclado virtual móvil.

## Veredicto y siguiente paso

No aprobado: 92,0 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-031: Subir a 12 px, el mínimo de la escala.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
