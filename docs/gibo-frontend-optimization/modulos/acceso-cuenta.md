# M01 · Acceso y cuenta

Informe individual de la fase de diagnóstico inicial (sección 9 y 17 del encargo). Evidencia: ejecutor de Playwright con axe-core, flujos por rol, Lighthouse y trazas del 2026-12-22 en el entorno aislado (modo desarrollo salvo Lighthouse y trazas, que usan compilación de producción). Las mediciones son con usuarios y datos de prueba.

| Dato | Valor |
| --- | --- |
| Rutas del inventario (02) | 2. `/login` (Inicio de sesión)<br>3. `/olvide-contrasena` (Recuperar contraseña)<br>4. `/restablecer-contrasena` (Restablecer contraseña)<br>5. `/activar-cuenta` (Activar cuenta)<br>6. `/cambiar-contrasena` (Cambiar contraseña (obligatorio))<br>8. `/perfil` (Mi perfil y tokens de acceso) |
| Nota inicial (rúbrica de la sección 16) | **85,3 / 100** (objetivo ≥ 95) |
| Veredicto | No aprobado: 85,3 < 95 |
| Hallazgos | H-007 (Alta), H-037 (Media), H-032 (Baja) |

## Evidencia revisada

- [EV-VIS-jefe-login](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-login.webp)
- [EV-VIS-jefe-perfil](../evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-perfil.webp)
- [EV-VIS-admin-perfil](../evidencias/antes/auditoria-visual/roles/EV-VIS-admin-perfil.webp)

Las métricas por pantalla (`metricas.jsonl`) y las capturas completas están en `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/`, fuera del repositorio.

## Observaciones verificadas

- `/login`, `/olvide-contrasena`, `/restablecer-contrasena`, `/activar-cuenta` y `/cambiar-contrasena` se midieron con el rol jefe a 1440×900: H1 de 18 px, 65 % del ancho usado, contenido hasta 616–808 px (67–89 % de la vista) y sin errores de consola. axe solo reportó la regla `region`.
- `/perfil`: H1 de 20 px, 56 % de la vista; el diálogo «Crear token» abre en 440×308 px con 5 campos y 0 violaciones serias de axe (también en 1280×720 y en oscuro).
- Con el administrador, el indicador de contexto de `/perfil` dice «Workspace › Demanda» (H-007).

## Hallazgos

| ID | Severidad | Criterio | Pantalla | Resta |
| --- | --- | --- | --- | --- |
| [H-007](../08-matriz-de-hallazgos.md#h-007) | Alta | Arquitectura de información | Indicador de contexto de la barra superior («Workspace › …») | −10 |
| [H-037](../08-matriz-de-hallazgos.md#h-037) | Media | Sistema de diseño | Tablas: `DataTable` frente a `ui/table` directo | −5 |
| [H-032](../08-matriz-de-hallazgos.md#h-032) | Baja | Accesibilidad | Todas las pantallas con barra superior | −2 |

## Calificación inicial

Método y reglas de base en [09-matriz-de-calificaciones-iniciales.md](../09-matriz-de-calificaciones-iniciales.md).

| Criterio | Peso | Nota | Justificación verificable |
| --- | ---: | ---: | --- |
| Calidad visual | 20 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 20 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Organización y arquitectura de información | 15 % | 78 | Base 88: la captura no se revisó una a una, solo las métricas − 10 (H-007, Alta) = 78 |
| Consistencia del sistema de diseño | 15 % | 83 | Base 88: la captura no se revisó una a una, solo las métricas − 5 (H-037, Media) = 83 |
| Funcionalidad | 10 % | 85 | Base 85: Las 5 rutas públicas y `/perfil` cargan sin errores; el envío de los formularios, el 429, la sesión expirada, el correo y el cambio forzado no se probaron (el entorno usa `dev-header`, sin `/login` real, y no hay SMTP). «Crear token» solo se abrió. |
| Aprovechamiento del espacio | 10 % | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 5 % | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 (H-032, Baja) = 88 |
| Rendimiento | 5 % | 85 | Base 85: Sin medición propia. |
| **Total ponderado** | 100 % | **85,3** | |

## No evaluado, con motivo

- Envío de formularios, mensajes de error, límite de intentos, token vencido y cambio de contraseña obligatorio: requieren modo `jwt` y correo.
- Capturas de las 4 rutas públicas restantes: están en la evidencia externa (`corrida-2/roles/capturas/jefe/…`) y no se curaron; no fueron revisadas una a una.

## Veredicto y siguiente paso

No aprobado: 85,3 < 95.

Primeras correcciones, por severidad (detalle y riesgo en la matriz de hallazgos):

1. H-007: Que las rutas transversales muestren su propio contexto (Cuenta, Gobierno, Administración) en lugar de heredar la última app. Afecta la regla de la sección 8 del encargo (indicadores de contexto).
1. H-037: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.
1. H-032: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esta fase no modifica código (`apps/`, `packages/`); las correcciones pertenecen a las fases de implementación.
