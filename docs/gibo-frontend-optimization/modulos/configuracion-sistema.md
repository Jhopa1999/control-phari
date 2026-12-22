# M20 · Configuración del sistema (SMTP, Tokens de acceso, Agentes de IA)

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 44. `/administracion/configuracion-smtp` (Configuración SMTP y administradores)<br>45. `/administracion/tokens-acceso` (Tokens de acceso (todas las personas))<br>46. `/administracion/ia` (Agentes de IA) |
| Nota inicial (rúbrica de la sección 16) | **85,8 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 85,8 < 95 |
| Hallazgos | H-007 (Alta), H-037 (Media), H-032 (Baja), H-046 (Baja) |

## Evidencia revisada

- [EV-VIS-admin-administracion_ia](../evidencias/antes/auditoria-visual/roles/EV-VIS-admin-administracion_ia.webp)
- [EV-VIS-jefe-administracion_ia-sin-acceso](../evidencias/antes/auditoria-visual/roles/EV-VIS-jefe-administracion_ia-sin-acceso.webp)
- [EV-PER-admin__administracion_ia](../evidencias/antes/permisos/EV-PER-admin__administracion_ia.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- Los tres módulos solo los tiene el administrador; el estado de sin acceso es un aviso de 189 px (17 % de la vista) y es el único caso donde la ruta se bloquea de forma explícita (modelo a replicar en H-003 y H-004).
- El indicador de contexto de ese estado dice «Demanda» (H-007).
- Agentes de IA usa `ui/table` directo (H-037) y presupuesto con `BudgetProgress`.
- Las capturas de SMTP, Tokens e IA no fueron revisadas una a una: la nota visual se apoya en métricas.

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-007](../08-matriz-de-hallazgos.md#h-007) | Alta | Arquitectura de información | Indicador de contexto de la barra superior («Workspace › …») | −10 |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |
| [H-046](../08-matriz-de-hallazgos.md#h-046) | Baja | Funcionalidad y permisos | Agentes de IA con administrador | 0 (ya reflejado) |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 20 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Organización y arquitectura de información | 15 % | 78 | Base 88: la captura no se revisó una a una, solo las métricas − 10 (H-007, Alta) = 78 |
| Consistencia del sistema de diseño | 15 % | 83 | Base 88: la captura no se revisó una a una, solo las métricas − 5 (H-037, Media) = 83 |
| Funcionalidad | 10 % | 90 | Base 90: Con el administrador las tres pantallas cargan sin errores; con el jefe, líder e integrante responden «No tienes acceso a esta pantalla» (verificado con jefe, líder e integrante). Guardar SMTP, prueba de envío, revocar token y editar agentes no se probaron. |
| Aprovechamiento del espacio | 10 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia; Agentes de IA tarda 10,4 s en estabilizarse frente a 4,4 s del resto (modo desarrollo). |
| **Total ponderado** | 100 % | **85,8** | |

## No evaluado, con motivo

- Correo de prueba (sin SMTP), credenciales de Bedrock, presupuesto y catálogo de modelos.
- Marca del detector sobre IA con el administrador (H-046).

## Veredicto y siguiente paso

No aprobado: 85,8 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-007: Que las rutas transversales muestren su propio contexto (Cuenta, Gobierno, Administración) en lugar de heredar la última app. Afecta la regla de la sección 8 del encargo (indicadores de contexto).
1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
