# 03. Diagnóstico inicial

Fase 1 y 2 del encargo (secciones 5, 6 y 9). Este documento sintetiza lo que muestran el inventario ([02](02-inventario-modulos-y-pantallas.md)), el análisis estático y la auditoría en ejecución. Fecha de la evidencia: 2026-12-22. No se modificó código.

## 1. Conclusión

GIBO ya tiene un sistema de diseño reconocible: 0 clases de paleta cruda en 341 archivos, tokens en `globals.css`, `PageLayout` y `PageHeader` en más de 40 vistas, H1 de 20 px y encabezado de 56 px en todas las pantallas, y **0 desbordamientos horizontales en 598 mediciones** (incluidos 375 px y 150 % de zoom). El diagnóstico no encuentra una interfaz que haya que rehacer. Encuentra 44 hallazgos concretos (2 críticos, 5 altos, 23 medios, 14 bajos), dos de ellos críticos, y una distancia entre módulos: algunos usan las piezas del sistema (Solicitudes, Inicio, Aprobaciones) y otros tienen su propia versión (tablas, acciones por fila, formularios largos).

Con la rúbrica de la sección 16, **ningún módulo alcanza 95**: el promedio de los 22 módulos es 88,9 y dos módulos (Bitácora y reporte semanal, Equipo y permisos) tienen un error crítico abierto. Las notas parten de un techo de procedimiento (ver [09](09-matriz-de-calificaciones-iniciales.md)) porque todavía no existe la evidencia «después». La matriz muestra qué restaría cada hallazgo y no una opinión.

## 2. Cobertura de la evidencia

| Medida | Resultado | Fuente |
| --- | --- | --- |
| Rutas inventariadas | 49 de 49 con estado de revisión | [02 §4.1](02-inventario-modulos-y-pantallas.md) |
| Mediciones pantalla × rol × resolución × zoom × tema | 598, 0 fallos de ejecución, 655 capturas, 47 rutas distintas | [resultados-auditoria-visual.md](herramientas/resultados-auditoria-visual.md) |
| axe-core | 220 pantallas (173 en claro, 47 en oscuro) y 54 diálogos abiertos | ídem |
| Flujo completo por roles | 23 de 23 pasos OK; 21 por la interfaz y 2 por la API (pasos 16 y 17); la solicitud pasó de registrada a cerrada con 3 roles | [resultados-flujos-lighthouse-trazas.md §1](herramientas/resultados-flujos-lighthouse-trazas.md) |
| Permisos | 30 rutas × 4 roles (120 cargas) y 12 acciones prohibidas a la API: 11 de 12 como se esperaba | ídem |
| Lighthouse (producción, 3 corridas) | 8 pantallas; rendimiento 100 en cinco, 97 y 96 en dos, 80 en Capacidad; accesibilidad, buenas prácticas y SEO 100 en todas | ídem §2 |
| Trazas de Chrome | 8 pantallas, 0 tareas de más de 50 ms (máximo 34 ms) | ídem §3 |
| Análisis estático | 341 archivos `.tsx`, 76 465 líneas | [resultados-estaticos.md](herramientas/resultados-estaticos.md) |

Capturas «antes» curadas (108 WebP) en [evidencias/antes/INDICE.md](evidencias/antes/INDICE.md). Las 22 notas se calificaron con la misma regla.

## 3. Lo que funciona y está medido

- **Responsive y zoom:** 0 de 598 mediciones con desbordamiento del documento o elementos fuera de la vista; a 80, 100, 125 y 150 % sin elementos cortados; en móvil las tablas pasan a tarjetas.
- **Contraste:** axe-core no reportó `color-contrast` en ninguna pantalla, en claro ni en oscuro. Es lo que axe detecta, no una revisión propia.
- **Diálogos y paneles:** 54 superficies abiertas, 0 violaciones serias o críticas, ninguna sobresale de la vista a 1280×720.
- **Alcance de datos:** una persona ajena a un proceso recibe 404 y no ve la solicitud; el líder no ve «Aprobar»; el menú coincide con los módulos del servidor en jefe, líder e integrante.
- **Rendimiento en producción:** FCP de 172 a 191 ms y TBT de 0 a 4 ms (red local, sin ralentizar la CPU); ninguna tarea larga en las 8 trazas.
- **Flujo de negocio:** el ciclo registrar → triage → priorización → aprobación → plan → ejecución → cierre funciona por la interfaz con tres roles distintos.

## 4. Hallazgos principales

### 4.1 Los diez de mayor impacto

| # | Hallazgo | Qué pasa |
| ---: | --- | --- |
| 1 | [H-002](08-matriz-de-hallazgos.md#h-002) | Un líder de proceso puede crear usuarios por la API (`POST /users` → 201) aunque la documentación reserva esa acción al jefe. Decisión de seguridad pendiente del propietario; bloquea Equipo y permisos. |
| 2 | [H-001](08-matriz-de-hallazgos.md#h-001) | Defecto crítico de ARIA en Bitácora (`aria-controls` apunta a un panel inexistente), en 6 pantallas. Bloquea Bitácora y Reporte semanal. |
| 3 | [H-008](08-matriz-de-hallazgos.md#h-008) | Capacidad es la única pantalla con rendimiento bajo (Lighthouse 80, CLS 0,479, 8659 nodos DOM). |
| 4 | [H-007](08-matriz-de-hallazgos.md#h-007) | El indicador de contexto de la barra superior depende del historial de navegación y nombra una aplicación equivocada en rutas transversales. |
| 5 | [H-005](08-matriz-de-hallazgos.md#h-005) | Nombres accesibles que no contienen el texto visible, en 10 pantallas en claro y 2 en oscuro (22 nodos en Mi trabajo con integrante). |
| 6 | [H-006](08-matriz-de-hallazgos.md#h-006) | Objetivos táctiles de menos de 24 px en Mi trabajo con integrante (9 nodos). |
| 7 | [H-003](08-matriz-de-hallazgos.md#h-003) | Con el administrador, Mi trabajo muestra el 403 de la API en bruto; otras 7 pantallas ajenas a su menú tampoco se bloquean (H-004). |
| 8 | [H-010](08-matriz-de-hallazgos.md#h-010) | El menú lateral deja Gobierno y Administración cortados a 1440×900 en las pantallas más usadas. |
| 9 | [H-017](08-matriz-de-hallazgos.md#h-017) | Triage y Priorización: botón de guardar lejos de la decisión y formularios de unos 2000 px en una sola columna (H-018, H-019). |
| 10 | [H-037](08-matriz-de-hallazgos.md#h-037) | Sistema de diseño partido: dos tablas distintas (`DataTable` y `ui/table`) y 247 valores arbitrarios que sustituyen a los tokens (H-038). |

Criterio de orden: severidad, luego el número de pantallas o roles afectados y luego si bloquea la aprobación de un módulo.

### 4.2 Por tema

- **Permisos y acceso:** H-002 (API), H-003 y H-004 (rutas fuera del menú del administrador, 403 en bruto), H-014 (peticiones que el rol no puede satisfacer), H-015 (ficha de activo con líder e integrante, por verificar).
- **Accesibilidad:** H-001 (crítico), H-005, H-006 (serios) y H-032 (`region`, en todas las pantallas). Ninguna requiere cambio visual.
- **Estructura global:** H-007 (contexto), H-010 (menú recortado), H-011 (2560×1440, 280 px de margen por lado) y H-031 (texto de 11 px).
- **Formularios y acciones:** H-017, H-018, H-019 (Triage y Priorización), H-045 (acta de 33 campos), H-020 y H-021 (acciones por fila).
- **Densidad y espacio:** H-024 (Capacidad), H-027 (ficha de 3114 px), H-023 (truncados en Portafolio), H-012 (estados vacíos grandes).
- **Sistema de diseño:** H-037 (tablas), H-038 (tokens), H-030 (códigos crudos en Maestras).
- **Arquitectura frontend (no puntúan en la rúbrica):** H-039 (vistas de más de 1000 líneas), H-040, H-041, H-042, H-043.

### 4.3 Hallazgos del plan anterior que la medición descartó o reclasificó

Los hallazgos preliminares de la auditoría visual se revisaron contra las capturas antes de entrar en la matriz:

- **«Altura de controles dispersa» (botón de 88 px en Capacidad, 76 en Controles, 64 en Portafolio, 66 en Recurrentes; input de 80 px en Priorización):** descartado como defecto. En Capacidad el valor coincide con la altura de fila de la matriz (unos 89 px), cuyas celdas son clicables; en Priorización el «input» de 80 px es el área de texto de la justificación; Portafolio y Recurrentes miden tiras de indicadores clicables. En Controles no se verificó qué elemento es.
- **«Menú lateral recorta contenido» (preliminar, solo en IA):** confirmado y ampliado en las capturas de Solicitudes, Priorización, Planificación, Capacidad y Aprobaciones (H-010).
- **«Breadcrumb incorrecto»:** acotado. En pantallas de la app Demanda («Solicitudes», «Capacidad») el texto es correcto; el defecto está en las rutas transversales (H-007). Que Bitácora diga «Demanda» no es un error.
- **«La Bitácora no tiene ARIA válido en admin»:** el resumen agregado lista jefe y líder; el administrador no aparece. H-001 usa la lista del resumen.

## 5. Decisiones que requieren autorización

Según la sección 18 del encargo estas cuestiones no se resuelven en la implementación sin autorización expresa:

| Tema | Hallazgo | Qué se pide decidir |
| --- | --- | --- |
| Permisos de la API | H-002 | ¿Un líder puede crear usuarios? Si no, restringir `POST /users` al jefe |
| Reglas de presentación del bloqueo por rol | H-003, H-004 | Bloquear en el cliente las rutas de módulos que el rol no tiene (no cambia permisos, sí lo que ve el administrador) |
| Comportamiento de Priorización | H-019 | Precargar la evaluación vigente o indicar que la nueva la reemplaza |
| Rutas duplicadas y placeholder | H-035, H-036 | Qué hacer con `/seguimiento/proyectos` y con las dos URL de una misma vista |
| Solo lectura de Maestras para líder e integrante | H-044 | Confirmar que es intencional |

## 6. Qué no se pudo evaluar

- **Playwright MCP y Chrome DevTools MCP** (sección 6 del encargo): no disponibles en esta sesión. Se usaron scripts de Playwright y CDP; no hubo inspección interactiva puntual.
- **Asistente de IA** (`/asistente/[id]`), triage con IA, acta con IA: IA no configurada en el entorno aislado.
- **Carga de archivos y correos:** sin S3 ni SMTP. El paso 17 del flujo (documentos de cierre) se hizo por la API tras fallar en la interfaz; no se sabe si es un defecto (H-028).
- **Modo `jwt`** (`/login` real, sesión expirada, cambio de contraseña forzado) y las páginas de error y 404.
- **Flujos de devolución y rechazo, escritura en la mayoría de los formularios y acciones destructivas:** el ejecutor solo abre y cierra diálogos.
- **Teclado y lector de pantalla:** orden de tabulación, foco visible, `Ctrl+K`.
- **Volumen:** 25 filas por página y 20 solicitudes; no hay medición con miles de filas ni evidencia para decidir virtualización.
- **Stylelint y Storybook:** no existen en el proyecto; instalarlos modifica `package.json` y es una decisión de la fase de sistema de diseño.
- **Capturas sin revisar una a una:** Inicio de sesión y cuenta, Auditoría, Mis permisos, Documentos, Procesos, Solicitantes, Documentos de cierre, SMTP, Tokens, Agentes de IA y Asistente (las notas visuales de esos módulos se apoyan en métricas y llevan base 88).

## 7. Estado de las restricciones del encargo

- No se modificó `apps/`, `packages/` ni `docs/aplicacion`. Esta fase solo escribe en `docs/gibo-frontend-optimization/`.
- No se tocaron permisos, autenticación, contratos de API ni base de datos del producto. El entorno aislado (base `gibo-audit-db`, puertos 3100 y 3101) es de prueba.
- H-002 es un hallazgo de seguridad: queda documentado y sin cambios.
- Quedaron en el entorno aislado 4 usuarios `auditoria.l.*` creados por la prueba de permisos (H-002).

## 8. Siguiente paso

Con esta matriz sigue la fase 3 (sistema de diseño) y la Spec de Kiro. Orden sugerido por riesgo y retorno: corregir H-001, H-005 y H-006 (accesibilidad, bajo riesgo), resolver H-002 con el propietario, H-007 y H-010 (estructura global) y luego tablas y formularios (H-037, H-017, H-018).
