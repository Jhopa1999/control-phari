# 13. Informe ejecutivo del diagnóstico

Resumen para quien decide. El detalle está en [03](03-diagnostico-inicial.md), [08](08-matriz-de-hallazgos.md), [09](09-matriz-de-calificaciones-iniciales.md), [10](10-plan-de-implementacion.md), [11](11-decisiones-abiertas.md) y [12](12-resultados-de-pruebas-linea-base.md). No se modificó código del producto.

> Contenido parafraseado por restricciones de licencia. Ninguna fuente se copia: se resume con palabras propias y se enlaza.

## 1. Conclusión

La interfaz de GIBO no necesita rehacerse. Ya tiene un sistema de diseño reconocible: 0 clases de paleta cruda en 341 archivos, tokens centralizados, `PageLayout` y `PageHeader` en más de 40 vistas y 0 desbordamientos horizontales en 598 mediciones. Lo que falta es cerrar la distancia entre módulos que usan las piezas del sistema y módulos que traen su propia versión (tablas, acciones por fila, formularios largos), y corregir 44 hallazgos concretos: 2 críticos, 5 altos, 23 medios y 14 bajos.

Con la rúbrica del encargo ningún módulo llega a 95. El promedio de los 22 módulos es 88,9 y dos tienen un error crítico abierto: Bitácora y reporte semanal (H-001, accesibilidad) y Equipo y permisos (H-002, permisos de la API). Las notas son un techo de procedimiento: todavía no existe la evidencia «después» que permitiría subirlas. Los criterios de la rúbrica están en [09](09-matriz-de-calificaciones-iniciales.md).

## 2. Calificación inicial por módulo

Objetivo: 95 por módulo y sin errores críticos.

| Módulo | Total | Veredicto |
| --- | ---: | --- |
| M01 Acceso y cuenta | 85,3 | No aprobado |
| M02 Workspace y estructura global | 87,3 | No aprobado |
| M03 Inicio (Panel del área) | 91,3 | No aprobado |
| M04 Mi trabajo | 87,4 | No aprobado |
| M05 Actividades recurrentes | 88,8 | No aprobado |
| M06 Solicitudes | 88,8 | No aprobado |
| M07 Triage | 90,8 | No aprobado |
| M08 Priorización | 89,8 | No aprobado |
| M09 Aprobaciones | 91,5 | No aprobado |
| M10 Planificación | 92,4 | No aprobado |
| M11 Capacidad | 89,3 | No aprobado |
| M12 Portafolio, Indicadores y Proyectos | 88,2 | No aprobado |
| M13 Bitácora y Reporte semanal | 89,1 | No aprobado: error crítico H-001 |
| M14 Reuniones y compromisos | 89,2 | No aprobado |
| M15 Activos y Documentos | 88,8 | No aprobado |
| M16 Controles de gobierno | 88,0 | No aprobado |
| M17 Auditoría y Mis permisos | 87,8 | No aprobado |
| M18 Equipo y permisos | 89,3 | No aprobado: error crítico H-002 |
| M19 Maestras y estructura | 86,4 | No aprobado |
| M20 Configuración del sistema | 85,8 | No aprobado |
| M21 Chat | 92,0 | No aprobado |
| M22 Asistente del portal | 87,6 | No aprobado |

Las notas más bajas son M01, M20, M19 y M02. En M01 y M20 la base visual es 88 porque la captura no se revisó una a una, y en M01, M02, M19 y M20 pesa un hallazgo de arquitectura de información (H-007, y H-010 en M02). La más alta, M10 Planificación (92,4), queda a 2,6 puntos del objetivo.

## 3. Los diez problemas de mayor impacto

Orden: severidad, número de pantallas o roles afectados y si bloquea la aprobación de un módulo.

| # | Hallazgo | Qué pasa | Tipo de salida |
| ---: | --- | --- | --- |
| 1 | H-002 | Un líder puede crear usuarios por la API (`POST /users` devolvió 201), aunque la documentación reserva esa acción al jefe | Decisión de seguridad (D-01) |
| 2 | H-001 | `aria-controls` apunta a un panel inexistente en las pestañas de Bitácora (6 pantallas) | Corrección sin cambio visual |
| 3 | H-008 | Capacidad es la única pantalla con rendimiento fuera de umbral (Lighthouse 80, CLS 0,479, 8659 nodos DOM) | Módulo puntual |
| 4 | H-007 | El indicador de contexto de la barra superior depende del historial y nombra una aplicación equivocada en rutas transversales | Estructura global |
| 5 | H-005 | Nombres accesibles que no contienen el texto visible en 10 pantallas en claro y 2 en oscuro (22 nodos en Mi trabajo con integrante) | Corrección sin cambio visual |
| 6 | H-006 | Objetivos táctiles de menos de 24 px en Mi trabajo con integrante (9 nodos) | Corrección sin cambio visual |
| 7 | H-003 y H-004 | Con administrador, Mi trabajo muestra el 403 de la API en bruto y otras 7 pantallas ajenas a su menú no se bloquean | Presentación por rol (D-02) |
| 8 | H-010 | El menú lateral deja Gobierno y Administración cortados a 1440×900 en las pantallas más usadas | Estructura global (D-06) |
| 9 | H-017 | En Triage y Priorización el botón de guardar queda lejos de la decisión y el formulario mide unos 2000 px en una columna (H-018, H-019) | Formularios |
| 10 | H-037 | Sistema de diseño partido: dos tablas distintas (`DataTable` y `ui/table`) y 247 valores arbitrarios que sustituyen a los tokens (H-038) | Tablas y tokens |

## 4. Plan por olas y esfuerzo estimado

Un PR por ola o por grupo de módulos. Esfuerzo en días de una persona; son estimaciones del plan [10](10-plan-de-implementacion.md) y se recalibran al cerrar la ola 2 con las horas reales.

| Ola | Contenido | PR | Riesgo | Esfuerzo | Depende de |
| --- | --- | ---: | --- | ---: | --- |
| 0 | Línea base de typecheck, lint y pruebas; calibrar regresión visual; decisiones | 1 | Bajo | 2 a 3 d | D-10 y D-14 |
| 1 | Accesibilidad y correcciones sin cambio visual (H-001, H-005, H-006, H-031 a H-034, H-022) | 1 | Bajo | 3 a 5 d | Ola 0 |
| 2 | Tokens y estructura global (H-038, H-010, H-007, H-011) | 2 | Medio | 5 a 7 d | Ola 1; D-06 y D-07 |
| 3 | Componentes compartidos (acciones por fila, jerarquía de Aprobaciones, preparación de tablas) | 2 | Medio | 5 a 7 d | Ola 2 |
| 4 | Tablas: migrar a un solo componente (H-037, H-023, H-030, H-012) | 4 | Medio | 8 a 12 d | Ola 3 |
| 5 | Formularios: Triage, Priorización, acta, Controles (H-017, H-018, H-045, H-019, H-026) | 3 | Medio a alto | 8 a 12 d | Ola 3; D-03 y D-11 |
| 6 | Módulos puntuales: Capacidad, ficha de solicitud, acceso por rol, rutas y configuración | 4 | Medio a alto | 10 a 15 d | Olas 3 a 5; D-01 a D-05 y D-15 |
| 7 | Estados no evaluados, teclado, medición «después» y calificaciones finales | 2 | Bajo | 5 a 7 d | Olas 1 a 6 |
| 8 (aparte) | Arquitectura: vistas de más de 1000 líneas, Asistente y Chat duplicados, caché de datos, código sin uso | 1 por tema | Alto | 10 a 20 d | D-13; no bloquea la aprobación visual |

Total de las olas 0 a 7: de 46 a 68 días. La ola 8 suma de 10 a 20 días y se decide aparte. El orden de módulos por riesgo y retorno (M02, M13, M04, M18, M19, M20, M01...) está en [10 §4](10-plan-de-implementacion.md). Cada PR cumple la puerta de calidad de [10 §5](10-plan-de-implementacion.md): typecheck, build, lint, specs e2e de la vista, axe, regresión visual, permisos, `docs/aplicacion` y `check:encoding`.

Mejora incremental frente a rediseño: las olas 1 a 7 son incrementales. Cambiar la identidad, reagrupar el menú, reconstruir la matriz de Capacidad o introducir librería de gráficos exigiría rediseño y queda fuera sin autorización ([10 §8](10-plan-de-implementacion.md)).

## 5. Decisiones abiertas que requieren autorización

Resumen de [11](11-decisiones-abiertas.md). Una decisión sin respuesta bloquea solo su tarea; D-10 y D-14 se piden antes de la ola 0 porque afectan a todos los PR. La columna ★ es la recomendación del diagnóstico.

| # | Decisión | ★ Recomendación | Bloquea |
| ---: | --- | --- | --- |
| D-01 | ¿Puede un líder crear usuarios por la API? (H-002) | Restringir `POST /users` al jefe | M18 y el crítico de permisos |
| D-02 | Bloquear en el cliente las pantallas fuera del menú del rol | Aplicar `ModuleGate` y no pedir datos | Ola 6c |
| D-03 | Priorización: ¿precargar la evaluación vigente? | Avisar que la nueva reemplaza la vigente, sin precargar | Ola 5c |
| D-04 | Rutas duplicadas y `/seguimiento/proyectos` | Documentar la ruta canónica y no eliminar | Ola 6d |
| D-05 | Maestras en solo lectura para líder e integrante | Confirmar que es intencional | Ola 6d |
| D-06 | Menú: ¿solo plegar o reagrupar? | Solo plegar y compactar | Ola 2b |
| D-07 | Ancho de contenido a 2560×1440 | Ancho `wide` de 2200 px solo para tablas y matriz | Ola 2b |
| D-08 | Barra superior marino y otros cambios de identidad | No cambiar la identidad | Nada |
| D-09 | Paleta de series para gráficos | Diferir; tonos semánticos con etiqueta | Visualizaciones nuevas |
| D-10 | Herramientas: `check:tokens`, regresión visual en CI, Knip, retiro de `separator` | Autorizar `check:tokens` y regresión visual; Knip como aviso | Olas 0 y 2 |
| D-11 | Acta por secciones y alta de solicitud como página | Acta por secciones dentro del diálogo; alta como página después | Ola 5 |
| D-12 | Textos de error, ayudas y etiquetas | Autorizar textos, no reglas | Ola 5 |
| D-13 | Arquitectura: dividir vistas, unificar Asistente y Chat, caché | Ola 8 aparte, tras la aprobación visual | Ola 8 |
| D-14 | `docs/aplicacion` y registro de cambios en cada PR | Sí, según la regla de sincronía | Todos los PR |
| D-15 | Capacidad: agrupar y reducir chips de la matriz | Agrupar por plantilla y chip solo si cambia; sin cambiar datos | Ola 6a |
| D-16 | Funciones nuevas (Gantt, vistas guardadas, densidad por usuario, acciones masivas, botón global de creación) | No hacerlas ahora | Nada |

H-002 es un hallazgo de seguridad: quedó documentado y sin cambios, por restricción del encargo. Las rutas fuera de las decisiones (H-013 descartado, H-016 por medir en producción, H-028 y H-029 por reproducir a mano) están en [10 §7](10-plan-de-implementacion.md).

## 6. Limitaciones

Lo siguiente acota cuánto se puede afirmar. El detalle y los motivos están en [12 §4](12-resultados-de-pruebas-linea-base.md).

- **Sin línea base de verificaciones del producto.** No se ejecutaron `typecheck`, lint, Jest ni las 60 specs e2e; solo `next build` como parte de Lighthouse. Hay que registrarla en la ola 0.
- **Sin Playwright MCP ni Chrome DevTools MCP.** No estaban disponibles y no se pueden configurar desde la sesión (`.kiro/settings` protegido). Se usaron scripts de Playwright y CDP; no hubo inspección interactiva puntual. Configuración sugerida en [herramientas/mcp-config-sugerida.md](herramientas/mcp-config-sugerida.md).
- **Accesibilidad parcial.** axe-core cubre una parte de WCAG. No se probó teclado, foco, `Ctrl+K` ni lector de pantalla; por eso la base de accesibilidad es 90.
- **Entorno sin IA, S3 ni SMTP, y en modo `dev-header`.** No se evaluaron el asistente, la carga de archivos, los correos, el `/login` real, la sesión expirada ni las páginas de error y 404.
- **Escritura poco cubierta.** Solo el camino feliz del flujo (23 pasos, 2 por la API). Devolución, rechazo, acciones destructivas y la mayoría de los formularios no se probaron. Los pasos 16 y 17 quedan por reproducir a mano (H-028, H-029).
- **Volumen y rendimiento.** Tablas de 25 filas; sin miles de filas, sin móvil ni CPU ralentizada y sin otros roles en Lighthouse. Sin medición de bundles. No hay evidencia para decidir virtualización.
- **Capturas sin revisión individual** en 11 pantallas (Inicio de sesión y cuenta, Auditoría, Mis permisos, Documentos, Procesos, Solicitantes, Documentos de cierre, SMTP, Tokens, Agentes de IA y Asistente): sus notas visuales usan base 88. Revisadas en la ola 0: ver [14](14-revision-capturas-pendientes.md).
- **Cobertura por rol y resolución desigual.** Tableta, móvil y zoom, solo con jefe; los otros roles, en 1440×900 y una muestra de 15 pantallas en 1280×720 y 1920×1080.
- **Notas con techo de procedimiento.** Sin evidencia «después» no pueden subir de la base; no es un juicio de que cada pantalla sea mediocre.
- **Stylelint, Storybook, `jscpd`:** no existen o no se instalaron; la duplicación por bloques de JSX no se midió.
- **Hallazgos con causa sin confirmar:** H-015 (ficha de activo con líder e integrante), H-016 (duplicados solo en desarrollo), caída puntual a 94 en una corrida de Mi trabajo, y el elemento que se desplaza en Capacidad (CLS 0,479).
- **Efectos en el entorno aislado:** 4 usuarios `auditoria.l.*` creados por la prueba de H-002. Ningún cambio en el producto.
- **Referencias externas:** las fuentes se resumieron con palabras propias; no se incorporó código ni texto de terceros ([01](01-referencias-e-investigacion.md)).

## 7. Qué se pide ahora

1. Responder D-10 y D-14 para abrir la ola 0.
2. Responder D-01 (seguridad de `POST /users`), que desbloquea el crítico de Equipo y permisos.
3. Con la ola 1 se corrige el otro crítico (H-001) y los dos hallazgos de accesibilidad de Mi trabajo, sin cambio visual y con riesgo bajo.

El programa quedó registrado como BL-102 en [`docs/BACKLOG.md`](../BACKLOG.md) y su especificación está en `.kiro/specs/gibo-frontend-optimization/`.
