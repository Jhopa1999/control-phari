# 08. Matriz de hallazgos (diagnóstico inicial)

Fecha de la evidencia: 2026-12-22. Total: **44 hallazgos**: 2 críticos, 5 altos, 23 medios y 14 bajos. Cada fila apunta a una captura (WebP en `evidencias/antes/`), a una métrica (`metricas.jsonl` de la evidencia externa), a un resultado de herramienta o a una línea de código.

Los identificadores H-013 (altura de controles, descartado: ver 03 §4.3) y H-025 (semántica de la matriz de Capacidad, integrada en H-024) no se usan.

Criterios de severidad:

| Severidad | Criterio | Resta en la nota del criterio |
| --- | --- | ---: |
| Crítica | Error de funcionalidad, accesibilidad, seguridad o permisos que impide aprobar el módulo (sección 16 del encargo) | 20 |
| Alta | Falla verificable con impacto en el usuario o violación seria de axe-core, o rendimiento fuera de umbral | 10 |
| Media | Inconsistencia o fricción verificable que no impide completar la tarea | 5 |
| Baja | Mejora menor, deuda o dato por confirmar | 2 |

Esfuerzo: S (horas), M (días), L (semana o más). Riesgo: probabilidad de efectos colaterales al corregir. Los hallazgos de categoría «Arquitectura frontend» y los marcados «0» no restan nota porque la rúbrica de la sección 16 no los incluye o ya están contados en otro criterio.

## Matriz

| ID | Módulo | Pantalla | Severidad | Categoría | Evidencia | Recomendación | Esfuerzo | Riesgo |
| --- | --- | --- | --- | --- | --- | --- | :-: | :-: |
| [H-001](#h-001) | M13 bitacora-semanal | Bitácora (`/seguimiento/bitacora`; `/seguimiento/novedades` redirige a ella) | Crítica | Accesibilidad | `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__seguimiento_bitacora`); `corrida-2/oscuro/metricas.jsonl` (clave `jefe__1440x900__z100__oscuro__seguimiento_bitacora`); [EV-VIS-jefe-seguimiento_bitacora](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_bitacora.webp) | Montar el contenido de la pestaña inactiva con `forceMount` o no emitir `aria-controls` hacia un panel que no está en el DOM; repetir axe en la pantalla. | S | Bajo |
| [H-002](#h-002) | M18 equipo | Equipo y permisos (API `POST /users`) | Crítica | Funcionalidad y permisos | `flujos/flujos.json → permisos (intento «Líder · Crear un usuario»: 201, esperado 403)`; `apps/api/src/modules/user/user.controller.ts:43 y :87-88`; `herramientas/resultados-flujos-lighthouse-trazas.md §1 «Visibilidad y permisos»`; [EV-PER-lider_menu](evidencias/antes/permisos/EV-PER-lider_menu.webp) | Es una decisión de seguridad que el encargo no permite tomar aquí (restricción: no modificar permisos). Confirmar con el propietario del producto si el líder debe crear usuarios; si no, añadir `@Roles(RoleCode.JEFE_AREA)` al método con una prueba Jest. Limpiar los 4 usuarios `auditoria.l.*` que dejó la prueba en el entorno aislado. | S | Medio |
| [H-003](#h-003) | M04 mi-trabajo | Mi trabajo con rol Administrador (`/mi-trabajo`) | Alta | Experiencia de usuario | [EV-PER-admin__mi_trabajo](evidencias/antes/permisos/EV-PER-admin__mi_trabajo.webp); [EV-VIS-admin-mi_trabajo](evidencias/antes/auditoria-visual/roles/EV-VIS-admin-mi_trabajo.webp); `corrida-2/roles/metricas.jsonl` (clave `admin__1440x900__z100__claro__mi_trabajo`) | Usar el mismo estado de «sin acceso» (`ModuleGate`/`NoAccessNotice`) que ya usan otras rutas cuando el rol no tiene el módulo, y no pedir los datos. | S | Bajo |
| [H-004](#h-004) | M06 solicitudes, M12 portafolio-indicadores, M13 bitacora-semanal, M16 controles-gobierno, M17 auditoria-permisos, M19 maestras-estructura | Siete pantallas que el administrador abre aunque no están en su menú | Media | Experiencia de usuario | [EV-PER-admin__demanda_solicitudes](evidencias/antes/permisos/EV-PER-admin__demanda_solicitudes.webp); [EV-PER-admin__seguimiento_portafolio](evidencias/antes/permisos/EV-PER-admin__seguimiento_portafolio.webp); [EV-PER-admin__seguimiento_proyectos](evidencias/antes/permisos/EV-PER-admin__seguimiento_proyectos.webp); [EV-PER-admin__seguimiento_semanal](evidencias/antes/permisos/EV-PER-admin__seguimiento_semanal.webp); [EV-PER-admin__administracion_frameworks](evidencias/antes/permisos/EV-PER-admin__administracion_frameworks.webp); [EV-PER-admin__gobierno_mis_permisos](evidencias/antes/permisos/EV-PER-admin__gobierno_mis_permisos.webp); [EV-PER-admin__administracion_maestras](evidencias/antes/permisos/EV-PER-admin__administracion_maestras.webp); `resumen-agregado.md → «Peticiones fallidas»` | Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación. | M | Bajo |
| [H-005](#h-005) | M04 mi-trabajo, M05 actividades-recurrentes, M12 portafolio-indicadores | Mi trabajo, Actividades recurrentes y Portafolio | Alta | Accesibilidad | `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__mi_trabajo`); `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__actividades_recurrentes`); `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__seguimiento_portafolio`); [EV-VIS-integrante-mi_trabajo](evidencias/antes/auditoria-visual/roles/EV-VIS-integrante-mi_trabajo.webp); [EV-VIS-jefe-actividades_recurrentes](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-actividades_recurrentes.webp) | Que el `aria-label` empiece por el texto visible («Vencidas, 0. Ir al grupo»). Corrección de texto, sin cambio visual. | S | Bajo |
| [H-006](#h-006) | M04 mi-trabajo | Mi trabajo con integrante (`/mi-trabajo`) | Alta | Accesibilidad | `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__mi_trabajo`); [EV-VIS-integrante-mi_trabajo](evidencias/antes/auditoria-visual/roles/EV-VIS-integrante-mi_trabajo.webp) | Subir el alto mínimo del enlace o separar los vecinos hasta cumplir 24 px. El estándar del proyecto ya fija 44 px en móvil. | S | Bajo |
| [H-007](#h-007) | M01 acceso-cuenta, M02 workspace-shell, M04 mi-trabajo, M19 maestras-estructura, M20 configuracion-sistema | Indicador de contexto de la barra superior («Workspace › …») | Alta | Arquitectura de información | [EV-VIS-admin-perfil](evidencias/antes/auditoria-visual/roles/EV-VIS-admin-perfil.webp); [EV-VIS-jefe-administracion_ia-sin-acceso](evidencias/antes/auditoria-visual/roles/EV-VIS-jefe-administracion_ia-sin-acceso.webp); [EV-PER-integrante__administracion_maestras](evidencias/antes/permisos/EV-PER-integrante__administracion_maestras.webp); [EV-PER-admin__mi_trabajo](evidencias/antes/permisos/EV-PER-admin__mi_trabajo.webp); [EV-VIS-jefe-administracion_maestras](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_maestras.webp); `apps/web/src/lib/navigation.ts:415` | Que las rutas transversales muestren su propio contexto (Cuenta, Gobierno, Administración) en lugar de heredar la última app. Afecta la regla de la sección 8 del encargo (indicadores de contexto). | S | Bajo |
| [H-008](#h-008) | M11 capacidad | Capacidad (`/activos/capacidad`) | Alta | Rendimiento | [EV-LH-capacidad](evidencias/antes/lighthouse/EV-LH-capacidad.webp); `lighthouse/capacidad_corrida1.json a corrida3.json`; `trazas/traza_capacidad.json` | Localizar los desplazamientos con `layout-shifts`, reservar la altura de la matriz mientras carga y evaluar renderizar solo las semanas visibles si crece el equipo. | M | Bajo |
| [H-009](#h-009) | M04 mi-trabajo, M10 planificacion | Mi trabajo y Planificación | Media | Rendimiento | [EV-LH-mi-trabajo](evidencias/antes/lighthouse/EV-LH-mi-trabajo.webp); [EV-LH-plan](evidencias/antes/lighthouse/EV-LH-plan.webp) | Reservar espacio para los bloques que cargan después (colas plegables, lista de solicitudes). | S | Bajo |
| [H-010](#h-010) | M02 workspace-shell | Menú lateral a 1440×900 | Media | Arquitectura de información | [EV-VIS-jefe-demanda_solicitudes](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_solicitudes.webp); [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp); [EV-VIS-jefe-seguimiento_plan](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_plan.webp); [EV-VIS-jefe-activos_capacidad](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_capacidad.webp); [EV-VIS-jefe-administracion_revision](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_revision.webp); `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__demanda_solicitudes`) | Plegar por defecto los grupos de las apps que no están activas (la sección «Workspace» ya es plegable) o comprimir el paso vertical entre ítems. | S | Bajo |
| [H-011](#h-011) | M02 workspace-shell, M06 solicitudes, M11 capacidad | Resolución 2560×1440 | Media | Aprovechamiento del espacio | [EV-VIS-jefe-2560x1440-demanda_solicitudes](evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-2560x1440-demanda_solicitudes.webp); [EV-VIS-jefe-2560x1440-activos_capacidad](evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-2560x1440-activos_capacidad.webp); `resumen-agregado.md → «Espacio vacío por viewport»` | Revisar el ancho máximo de `PageLayout` `fluid` (1760 px) y el uso de listados en dos columnas o columnas adicionales a partir de 1800 px (`min-[1800px]` ya se usa 5 veces). | M | Medio |
| [H-012](#h-012) | M04 mi-trabajo, M05 actividades-recurrentes, M13 bitacora-semanal, M19 maestras-estructura | Pantallas con poca ocupación a 1440×900 (jefe) | Baja | Aprovechamiento del espacio | [EV-VIS-jefe-mi_trabajo](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-mi_trabajo.webp); [EV-VIS-jefe-actividades_recurrentes](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-actividades_recurrentes.webp); [EV-VIS-jefe-seguimiento_bitacora](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_bitacora.webp); [EV-VIS-jefe-administracion_areas](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_areas.webp); `resumen-agregado.md → «Medidas por ruta»` | Volver a medir con datos de volumen realista antes de actuar. Si se confirma, acercar la tarjeta de estado vacío al encabezado y reducir su alto. | S | Bajo |
| [H-014](#h-014) | M05 actividades-recurrentes, M06 solicitudes | Peticiones que el rol no puede satisfacer | Media | Funcionalidad y permisos | `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__demanda_solicitudes_id`); `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__actividades_recurrentes`); `resumen-agregado.md → «Consola» y «Peticiones fallidas»` | Condicionar las peticiones a las capacidades de `/me/permissions` que ya conoce el cliente. | M | Medio |
| [H-015](#h-015) | M15 activos-documentos | Ficha del activo (`/activos/catalogo/[id]`) con líder e integrante | Media | Funcionalidad y permisos | `corrida-2/roles/metricas.jsonl` (clave `lider__1440x900__z100__claro__activos_catalogo_id`); `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__activos_catalogo_id`); `resumen-agregado.md → «404 GET /assets/:id (8)»` | Repetir con un activo asociado al proceso del líder. Si el alcance es correcto, el mensaje debería explicar que no tiene acceso en lugar de «no encontrado» (la política de no revelar existencia se mantiene en solicitudes). | S | Bajo |
| [H-016](#h-016) | M02 workspace-shell | Peticiones duplicadas del shell (modo desarrollo) | Baja | Rendimiento | `resumen-agregado.md → «Peticiones duplicadas»`; `herramientas/resultados-estaticos.md §6` | Medir en la compilación de producción antes de tocar; si persiste, compartir resultados (hay `listProcesses` en 14 carpetas sin caché). | M | Medio |
| [H-017](#h-017) | M07 triage, M08 priorizacion | Triage y Priorización: ubicación de la acción principal | Media | Experiencia de usuario | [EV-VIS-jefe-demanda_triage](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_triage.webp); [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp); [EV-FLU-02-triage](evidencias/antes/flujos/EV-FLU-02-triage.webp); [EV-FLU-03-priorizacion](evidencias/antes/flujos/EV-FLU-03-priorizacion.webp) | Barra de acciones fija al pie de la columna del formulario (ya propuesta en `design-system-desktop.md` §7). | M | Bajo |
| [H-018](#h-018) | M07 triage, M08 priorizacion | Triage y Priorización: longitud del formulario | Media | Aprovechamiento del espacio | [EV-VIS-jefe-demanda_triage](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_triage.webp); [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp); `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__demanda_triage`) | Formulario en dos columnas desde `lg` (regla de `design-system-desktop.md` §7) y la ficha de la solicitud como panel lateral, no debajo. | M | Medio |
| [H-019](#h-019) | M08 priorizacion | Priorización: evaluación vigente frente a formulario vacío | Media | Experiencia de usuario | [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp) | Decidir con el propietario del producto si el formulario debe precargar la evaluación vigente o indicar «Nueva evaluación reemplaza la de 22 dic 2026». | S | Medio |
| [H-020](#h-020) | M09 aprobaciones | Aprobaciones: jerarquía de acciones | Media | Sistema de diseño | [EV-VIS-jefe-administracion_revision](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_revision.webp); [EV-FLU-05-aprobacion](evidencias/antes/flujos/EV-FLU-05-aprobacion.webp); [EV-FLU-08-plan-autorizar](evidencias/antes/flujos/EV-FLU-08-plan-autorizar.webp) | Un único patrón: acción afirmativa rellena, negativa con contorno, el resto en «…». Es el pendiente BL-029 de acciones de fila. | M | Bajo |
| [H-021](#h-021) | M15 activos-documentos, M19 maestras-estructura | Acciones por fila en Activos y Maestras | Media | Sistema de diseño | [EV-VIS-jefe-activos_catalogo](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_catalogo.webp); [EV-VIS-jefe-administracion_maestras](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_maestras.webp); [EV-VIS-jefe-administracion_areas](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_areas.webp); [EV-VIS-jefe-gobierno_equipo](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-gobierno_equipo.webp) | Aplicar `RowActions` de forma uniforme (una acción principal y el resto en «…»); pendiente BL-029. | M | Bajo |
| [H-022](#h-022) | M10 planificacion | Planificación: estado inicial | Baja | Experiencia de usuario | [EV-VIS-jefe-seguimiento_plan](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_plan.webp); `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__seguimiento_plan`) | Texto propio de la pantalla («Elige una solicitud para ver o armar su plan») y, si hay una sola solicitud pendiente, abrirla. | S | Bajo |
| [H-023](#h-023) | M12 portafolio-indicadores | Portafolio: textos truncados con espacio libre | Media | Calidad visual | [EV-VIS-jefe-seguimiento_portafolio](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_portafolio.webp); `resumen-agregado.md → «Desbordamiento y recortes»` | Repartir el ancho: más para el título, menos para «Entrega»; `line-clamp-2` en el título. | S | Bajo |
| [H-024](#h-024) | M11 capacidad | Capacidad: matriz semanal | Media | Aprovechamiento del espacio | [EV-VIS-jefe-activos_capacidad](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_capacidad.webp); `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__activos_capacidad`); [EV-LH-capacidad](evidencias/antes/lighthouse/EV-LH-capacidad.webp) | Mostrar el chip solo cuando cambia de estado respecto a «Holgura», agrupar las personas con plantilla por defecto y revisar `role=grid`/`table` de la matriz. | M | Medio |
| [H-026](#h-026) | M16 controles-gobierno | Controles de gobierno: elegir solicitud | Media | Experiencia de usuario | [EV-VIS-jefe-administracion_frameworks](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_frameworks.webp) | Un solo mecanismo: la lista con búsqueda y paginación (BL-081 ya lo pide para Controles). | M | Bajo |
| [H-027](#h-027) | M06 solicitudes | Ficha de la solicitud (`/demanda/solicitudes/[id]`) | Media | Aprovechamiento del espacio | [EV-VIS-jefe-demanda_solicitudes_id](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_solicitudes_id.webp); [EV-VIS-jefe-seguimiento_portafolio_id](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_portafolio_id.webp) | Colocar «Cierre del proyecto» y «Ejecución» en la columna con espacio, listar los requisitos de cierre en una tabla compacta y mostrar el motivo del botón en una línea. | M | Medio |
| [H-028](#h-028) | M06 solicitudes | Cierre: carga de documentos desde la interfaz | Media | Funcionalidad y permisos | [EV-FLU-17-cierre-documentos](evidencias/antes/flujos/EV-FLU-17-cierre-documentos.webp); `flujos/flujos.json (paso 17)` | Reproducir a mano con el botón «Agregar enlace» de cada requisito antes de clasificarlo como defecto. | S | Bajo |
| [H-029](#h-029) | M16 controles-gobierno | Controles GC4/GC5: operación desde la interfaz | Media | Funcionalidad y permisos | [EV-FLU-16-gobierno-gc4-gc5](evidencias/antes/flujos/EV-FLU-16-gobierno-gc4-gc5.webp); `flujos/flujos.json (paso 16)` | Recorrer a mano GC4 y GC5 desde la pantalla. | S | Bajo |
| [H-030](#h-030) | M19 maestras-estructura | Maestras: códigos internos y filtro con botón | Media | Experiencia de usuario | [EV-VIS-jefe-administracion_maestras](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_maestras.webp) | Mostrar el nombre del catálogo (el código en gris) y aplicar el filtro al elegir. | M | Bajo |
| [H-031](#h-031) | M02 workspace-shell, M14 reuniones, M21 chat | Texto de 11 px | Baja | Sistema de diseño | `resumen-agregado.md → «Medidas por ruta»`; `herramientas/resultados-estaticos.md §2` | Subir a 12 px, el mínimo de la escala. | S | Bajo |
| [H-032](#h-032) | Todos los módulos | Todas las pantallas con barra superior | Baja | Accesibilidad | `resumen-agregado.md → «Accesibilidad (axe-core)»`; `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__inicio`) | Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado. | S | Bajo |
| [H-033](#h-033) | M19 maestras-estructura | Documentos de cierre (`/administracion/documentos-cierre`) | Baja | Accesibilidad | `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__administracion_documentos_cierre`) | Dar un nombre distinto a cada sección. | S | Bajo |
| [H-034](#h-034) | M02 workspace-shell | Logotipo del menú | Baja | Rendimiento | `resumen-agregado.md → «Consola»` | Añadir `loading="eager"` o `priority` al logotipo. | S | Bajo |
| [H-035](#h-035) | M12 portafolio-indicadores | Proyectos (`/seguimiento/proyectos`) | Baja | Arquitectura de información | [EV-VIS-jefe-seguimiento_proyectos](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_proyectos.webp); `herramientas/cobertura-e2e.mjs` | Decidir si se retira la ruta o se redirige a Portafolio (decisión de producto; no se elimina funcionalidad sin autorización). | S | Bajo |
| [H-036](#h-036) | M12 portafolio-indicadores, M19 maestras-estructura | Dos URL para una pantalla | Baja | Arquitectura de información | `02-inventario-modulos-y-pantallas.md §11 I-02` | Documentar la ruta canónica; no eliminar sin autorización (enlaces antiguos). | S | Medio |
| [H-037](#h-037) | M01 acceso-cuenta, M03 inicio, M04 mi-trabajo, M05 actividades-recurrentes, M06 solicitudes, M11 capacidad, M12 portafolio-indicadores, M14 reuniones, M15 activos-documentos, M16 controles-gobierno, M19 maestras-estructura, M20 configuracion-sistema | Tablas: `DataTable` frente a `ui/table` directo | Media | Sistema de diseño | `herramientas/resultados-estaticos.md §5`; `resumen-agregado.md → «Medidas por ruta»` | Migrar a `DataTable` por oleadas, empezando por las tablas con más filas. | L | Medio |
| [H-038](#h-038) | M02 workspace-shell | Tokens: valores arbitrarios fuera de escala | Media | Sistema de diseño | `herramientas/resultados-estaticos.md §1 a §3` | Tokenizar anchos y radios en `globals.css` en la fase de sistema de diseño. | L | Medio |
| [H-039](#h-039) | M07 triage, M10 planificacion, M11 capacidad, M14 reuniones, M15 activos-documentos | Vistas de más de 1000 líneas | Media | Arquitectura frontend (fuera de la rúbrica) | `herramientas/resultados-estaticos.md §4` | Dividir por responsabilidad en la fase 10 (BL-014), sin reescribir. | L | Alto |
| [H-040](#h-040) | M21 chat, M22 asistente | Componentes duplicados Asistente/Chat | Baja | Arquitectura frontend (fuera de la rúbrica) | `herramientas/resultados-estaticos.md §5` | Extraer el compositor y el hilo comunes solo si el costo lo justifica. | M | Medio |
| [H-041](#h-041) | M02 workspace-shell | Datos sin caché compartida | Media | Arquitectura frontend (fuera de la rúbrica) | `herramientas/resultados-estaticos.md §6`; `resumen-agregado.md → «Peticiones duplicadas»` | Evaluar un hook de recurso compartido (`useResource` ya existe en 5 archivos) antes de añadir dependencias. | L | Alto |
| [H-042](#h-042) | M02 workspace-shell | Código sin uso | Baja | Arquitectura frontend (fuera de la rúbrica) | `herramientas/salida-knip-apps-web.txt` | Limpiar en la fase 10 tras comprobar los falsos positivos. | S | Medio |
| [H-043](#h-043) | M02 workspace-shell | Documentación del menú | Baja | Arquitectura frontend (fuera de la rúbrica) | `apps/web/src/lib/navigation.ts:178`; `02-inventario-modulos-y-pantallas.md §11 I-01` | Corregir la documentación (fuera de este encargo: `docs/aplicacion` no se toca aquí). | S | Bajo |
| [H-044](#h-044) | M19 maestras-estructura | Maestras en solo lectura para líder e integrante | Baja | Experiencia de usuario | [EV-PER-lider__administracion_maestras](evidencias/antes/permisos/EV-PER-lider__administracion_maestras.webp); [EV-PER-integrante__administracion_maestras](evidencias/antes/permisos/EV-PER-integrante__administracion_maestras.webp) | Confirmar que es intencional. | S | Bajo |
| [H-045](#h-045) | M14 reuniones | Reuniones: formulario «Nueva acta» y «Editar acta» | Media | Experiencia de usuario | [EV-VIS-dialogo-seguimiento_reuniones-dlg1](evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-seguimiento_reuniones-dlg1.webp); [EV-VIS-dialogo-seguimiento_reuniones-dlg2](evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-seguimiento_reuniones-dlg2.webp); `resumen-agregado.md → «Diálogos, paneles y formularios»` | Agrupar en secciones con navegación interna (regla de formularios largos del sistema de diseño) y mover a un segundo paso lo opcional. | M | Medio |
| [H-046](#h-046) | M20 configuracion-sistema | Agentes de IA con administrador | Baja | Funcionalidad y permisos | [EV-PER-admin__administracion_ia](evidencias/antes/permisos/EV-PER-admin__administracion_ia.webp); [EV-VIS-admin-administracion_ia](evidencias/antes/auditoria-visual/roles/EV-VIS-admin-administracion_ia.webp); `corrida-2/roles/metricas.jsonl` (clave `admin__1440x900__z100__claro__administracion_ia`) | Inspeccionar el DOM de la ruta con el administrador. | S | Bajo |

## Resumen por severidad y módulo

| Módulo | Críticos | Altos | Medios | Bajos | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| M01 Acceso y cuenta | 0 | 1 | 1 | 1 | 3 |
| M02 Workspace y estructura global (menú, barra superior, errores) | 0 | 1 | 4 | 6 | 11 |
| M03 Inicio (Panel del área) | 0 | 0 | 1 | 1 | 2 |
| M04 Mi trabajo (y detalle de tarea) | 0 | 4 | 2 | 2 | 8 |
| M05 Actividades recurrentes | 0 | 1 | 2 | 2 | 5 |
| M06 Solicitudes (bandeja y ficha) | 0 | 0 | 6 | 1 | 7 |
| M07 Triage | 0 | 0 | 3 | 1 | 4 |
| M08 Priorización | 0 | 0 | 3 | 1 | 4 |
| M09 Aprobaciones | 0 | 0 | 1 | 1 | 2 |
| M10 Planificación | 0 | 0 | 2 | 2 | 4 |
| M11 Capacidad | 0 | 1 | 4 | 1 | 6 |
| M12 Portafolio, Indicadores y Proyectos | 0 | 1 | 3 | 3 | 7 |
| M13 Bitácora y Reporte semanal | 1 | 0 | 1 | 2 | 4 |
| M14 Reuniones y compromisos | 0 | 0 | 3 | 2 | 5 |
| M15 Activos y Documentos | 0 | 0 | 4 | 1 | 5 |
| M16 Controles de gobierno | 0 | 0 | 4 | 1 | 5 |
| M17 Auditoría y Mis permisos | 0 | 0 | 1 | 1 | 2 |
| M18 Equipo y permisos | 1 | 0 | 0 | 1 | 2 |
| M19 Maestras y estructura (Áreas, Procesos, Solicitantes, Documentos de cierre) | 0 | 1 | 4 | 5 | 10 |
| M20 Configuración del sistema (SMTP, Tokens de acceso, Agentes de IA) | 0 | 1 | 1 | 2 | 4 |
| M21 Chat | 0 | 0 | 0 | 3 | 3 |
| M22 Asistente del portal | 0 | 0 | 0 | 2 | 2 |

Un hallazgo transversal cuenta en cada módulo que afecta; el total de la matriz cuenta cada hallazgo una vez.

## Detalle

### H-001

**Crítica · Accesibilidad · Bitácora (`/seguimiento/bitacora`; `/seguimiento/novedades` redirige a ella)**

axe-core `aria-valid-attr-value` (impacto crítico): la pestaña «Mis diarios» (`#radix-_r_1b_-trigger-mis`) declara `aria-controls="radix-_r_1b_-content-mis"` y ese contenido no existe en el DOM. Aparece con jefe y líder en claro (4 pantallas) y con jefe en oscuro (2).

Módulos: M13 bitacora-semanal.

Evidencia:

- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__seguimiento_bitacora`)
- `corrida-2/oscuro/metricas.jsonl` (clave `jefe__1440x900__z100__oscuro__seguimiento_bitacora`)
- [EV-VIS-jefe-seguimiento_bitacora](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_bitacora.webp)

Recomendación: Montar el contenido de la pestaña inactiva con `forceMount` o no emitir `aria-controls` hacia un panel que no está en el DOM; repetir axe en la pantalla.

Esfuerzo S, riesgo Bajo.

### H-002

**Crítica · Funcionalidad y permisos · Equipo y permisos (API `POST /users`)**

Un líder de proceso crea un usuario por la API (`POST /users` respondió 201). La documentación y la matriz de capacidades reservan «Invitar y gestionar el equipo» al jefe (`team.manage`) y el resumen de Swagger del endpoint dice «solo JEFE_AREA», pero `user.controller.ts:43` autoriza a ADMIN, JEFE_AREA y LIDER_PROCESO para toda la clase y el método `@Post()` (línea 87) no define `@Roles` propio. No se revisó el resto de la cadena de autorización. En la interfaz el líder no ve «Equipo y permisos» (menú de 22 módulos), así que el riesgo está en la API.

Módulos: M18 equipo.

Evidencia:

- `flujos/flujos.json → permisos (intento «Líder · Crear un usuario»: 201, esperado 403)`
- `apps/api/src/modules/user/user.controller.ts:43 y :87-88`
- `herramientas/resultados-flujos-lighthouse-trazas.md §1 «Visibilidad y permisos»`
- [EV-PER-lider_menu](evidencias/antes/permisos/EV-PER-lider_menu.webp)

Recomendación: Es una decisión de seguridad que el encargo no permite tomar aquí (restricción: no modificar permisos). Confirmar con el propietario del producto si el líder debe crear usuarios; si no, añadir `@Roles(RoleCode.JEFE_AREA)` al método con una prueba Jest. Limpiar los 4 usuarios `auditoria.l.*` que dejó la prueba en el entorno aislado.

Esfuerzo S, riesgo Medio.

### H-003

**Alta · Experiencia de usuario · Mi trabajo con rol Administrador (`/mi-trabajo`)**

La ruta no se bloquea para el administrador (no está en su menú) y el cuerpo muestra «No fue posible cargar tu trabajo. No tienes el rol necesario para esta operación.», que es el 403 de la API en bruto y no un estado de acceso denegado. Provoca 9 respuestas 403 en `my-work`, `commitments/my-work` y `closure/pending-documents` por carga.

Módulos: M04 mi-trabajo.

Evidencia:

- [EV-PER-admin__mi_trabajo](evidencias/antes/permisos/EV-PER-admin__mi_trabajo.webp)
- [EV-VIS-admin-mi_trabajo](evidencias/antes/auditoria-visual/roles/EV-VIS-admin-mi_trabajo.webp)
- `corrida-2/roles/metricas.jsonl` (clave `admin__1440x900__z100__claro__mi_trabajo`)

Recomendación: Usar el mismo estado de «sin acceso» (`ModuleGate`/`NoAccessNotice`) que ya usan otras rutas cuando el rol no tiene el módulo, y no pedir los datos.

Esfuerzo S, riesgo Bajo.

### H-004

**Media · Experiencia de usuario · Siete pantallas que el administrador abre aunque no están en su menú**

Con rol Administrador abren sin bloqueo `/demanda/solicitudes`, `/seguimiento/portafolio`, `/seguimiento/proyectos`, `/seguimiento/semanal`, `/administracion/frameworks`, `/gobierno/mis-permisos` y `/administracion/maestras`; cada una carga su título y la API responde 403 a las peticiones (`portfolio`, `portfolio/summary`, `assets`, `weekly-reports`, `documents`). La API sí rechaza: no hay fuga de datos observada. El cuadro de 120 cargas arroja 9 discrepancias menú/ruta para el administrador.

Módulos: M06 solicitudes, M12 portafolio-indicadores, M13 bitacora-semanal, M16 controles-gobierno, M17 auditoria-permisos, M19 maestras-estructura.

Evidencia:

- [EV-PER-admin__demanda_solicitudes](evidencias/antes/permisos/EV-PER-admin__demanda_solicitudes.webp)
- [EV-PER-admin__seguimiento_portafolio](evidencias/antes/permisos/EV-PER-admin__seguimiento_portafolio.webp)
- [EV-PER-admin__seguimiento_proyectos](evidencias/antes/permisos/EV-PER-admin__seguimiento_proyectos.webp)
- [EV-PER-admin__seguimiento_semanal](evidencias/antes/permisos/EV-PER-admin__seguimiento_semanal.webp)
- [EV-PER-admin__administracion_frameworks](evidencias/antes/permisos/EV-PER-admin__administracion_frameworks.webp)
- [EV-PER-admin__gobierno_mis_permisos](evidencias/antes/permisos/EV-PER-admin__gobierno_mis_permisos.webp)
- [EV-PER-admin__administracion_maestras](evidencias/antes/permisos/EV-PER-admin__administracion_maestras.webp)
- `resumen-agregado.md → «Peticiones fallidas»`

Recomendación: Bloquear en el cliente las rutas de módulos que el rol no tiene con un estado explicativo, igual que `/administracion/ia` con el jefe («No tienes acceso a esta pantalla»). No cambia permisos: solo la presentación.

Esfuerzo M, riesgo Bajo.

### H-005

**Alta · Accesibilidad · Mi trabajo, Actividades recurrentes y Portafolio**

axe-core `label-content-name-mismatch` (serio, WCAG 2.5.3): el nombre accesible no contiene el texto visible. Mi trabajo con integrante 22 nodos (p. ej. el control de avance dentro de `#mt-grupo-overdue`) y con líder 2; Actividades recurrentes 3 nodos con jefe, líder e integrante (`button[aria-label="Vencidas: 0. Ir al grupo"]`); Portafolio 1 nodo. 10 pantallas en claro y 2 en oscuro.

Módulos: M04 mi-trabajo, M05 actividades-recurrentes, M12 portafolio-indicadores.

Evidencia:

- `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__mi_trabajo`)
- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__actividades_recurrentes`)
- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__seguimiento_portafolio`)
- [EV-VIS-integrante-mi_trabajo](evidencias/antes/auditoria-visual/roles/EV-VIS-integrante-mi_trabajo.webp)
- [EV-VIS-jefe-actividades_recurrentes](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-actividades_recurrentes.webp)

Recomendación: Que el `aria-label` empiece por el texto visible («Vencidas, 0. Ir al grupo»). Corrección de texto, sin cambio visual.

Esfuerzo S, riesgo Bajo.

### H-006

**Alta · Accesibilidad · Mi trabajo con integrante (`/mi-trabajo`)**

axe-core `target-size` (serio, WCAG 2.5.8): 9 nodos con objetivo táctil menor de 24 px (enlaces de título con `min-h-6`, 22 px de alto, y vecinos a menos de 24 px).

Módulos: M04 mi-trabajo.

Evidencia:

- `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__mi_trabajo`)
- [EV-VIS-integrante-mi_trabajo](evidencias/antes/auditoria-visual/roles/EV-VIS-integrante-mi_trabajo.webp)

Recomendación: Subir el alto mínimo del enlace o separar los vecinos hasta cumplir 24 px. El estándar del proyecto ya fija 44 px en móvil.

Esfuerzo S, riesgo Bajo.

### H-007

**Alta · Arquitectura de información · Indicador de contexto de la barra superior («Workspace › …»)**

En rutas transversales (Perfil, Administración, Gobierno) el indicador no nombra la pantalla donde está el usuario: «Demanda» en `/perfil` del administrador, en `/mi-trabajo` del administrador y en `/administracion/ia` con el jefe (pantalla «No tienes acceso»); «Chat» en Maestras del integrante. Con el jefe en Maestras muestra «Administración». `resolveActiveApp` (`navigation.ts:415` y siguientes) usa la app «última usada» o la primera visible cuando la ruta no pertenece a una app, de modo que el texto depende del historial de navegación.

Módulos: M01 acceso-cuenta, M02 workspace-shell, M04 mi-trabajo, M19 maestras-estructura, M20 configuracion-sistema.

Evidencia:

- [EV-VIS-admin-perfil](evidencias/antes/auditoria-visual/roles/EV-VIS-admin-perfil.webp)
- [EV-VIS-jefe-administracion_ia-sin-acceso](evidencias/antes/auditoria-visual/roles/EV-VIS-jefe-administracion_ia-sin-acceso.webp)
- [EV-PER-integrante__administracion_maestras](evidencias/antes/permisos/EV-PER-integrante__administracion_maestras.webp)
- [EV-PER-admin__mi_trabajo](evidencias/antes/permisos/EV-PER-admin__mi_trabajo.webp)
- [EV-VIS-jefe-administracion_maestras](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_maestras.webp)
- `apps/web/src/lib/navigation.ts:415`

Recomendación: Que las rutas transversales muestren su propio contexto (Cuenta, Gobierno, Administración) en lugar de heredar la última app. Afecta la regla de la sección 8 del encargo (indicadores de contexto).

Esfuerzo S, riesgo Bajo.

### H-008

**Alta · Rendimiento · Capacidad (`/activos/capacidad`)**

Lighthouse sobre compilación de producción: rendimiento 80 en las tres corridas, CLS 0,479 (bueno: hasta 0,1); la traza muestra 8659 nodos DOM, tres veces las demás pantallas. No se identificó qué elemento se desplaza (la auditoría `layout-shifts` de cada JSON lo detalla). La nota de Rendimiento del módulo es el valor de Lighthouse, por eso no se resta de nuevo.

Módulos: M11 capacidad.

Evidencia:

- [EV-LH-capacidad](evidencias/antes/lighthouse/EV-LH-capacidad.webp)
- `lighthouse/capacidad_corrida1.json a corrida3.json`
- `trazas/traza_capacidad.json`

Recomendación: Localizar los desplazamientos con `layout-shifts`, reservar la altura de la matriz mientras carga y evaluar renderizar solo las semanas visibles si crece el equipo.

Esfuerzo M, riesgo Bajo. No resta nota (ya reflejado o fuera de la rúbrica).

### H-009

**Media · Rendimiento · Mi trabajo y Planificación**

CLS de 0,101 en Mi trabajo y 0,117 en Planificación, apenas sobre el umbral de 0,1; rendimiento 97 y 96. Ya contado en la nota de Rendimiento (Lighthouse).

Módulos: M04 mi-trabajo, M10 planificacion.

Evidencia:

- [EV-LH-mi-trabajo](evidencias/antes/lighthouse/EV-LH-mi-trabajo.webp)
- [EV-LH-plan](evidencias/antes/lighthouse/EV-LH-plan.webp)

Recomendación: Reservar espacio para los bloques que cargan después (colas plegables, lista de solicitudes).

Esfuerzo S, riesgo Bajo. No resta nota (ya reflejado o fuera de la rúbrica).

### H-010

**Media · Arquitectura de información · Menú lateral a 1440×900**

La lista de navegación desplaza dentro de la barra (`nav.nav-scroll-shadow`: alto 749 px, contenido 1035 px en Solicitudes) y deja a medias el grupo «Gobierno» en el borde inferior; en las capturas de Solicitudes, Priorización, Planificación, Capacidad y Aprobaciones se ve «Gobierno» o «Auditoría» cortados. Los ítems de Controles, Auditoría y Administración quedan por debajo del borde y exigen desplazar el menú.

Módulos: M02 workspace-shell.

Evidencia:

- [EV-VIS-jefe-demanda_solicitudes](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_solicitudes.webp)
- [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp)
- [EV-VIS-jefe-seguimiento_plan](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_plan.webp)
- [EV-VIS-jefe-activos_capacidad](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_capacidad.webp)
- [EV-VIS-jefe-administracion_revision](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_revision.webp)
- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__demanda_solicitudes`)

Recomendación: Plegar por defecto los grupos de las apps que no están activas (la sección «Workspace» ya es plegable) o comprimir el paso vertical entre ítems.

Esfuerzo S, riesgo Bajo.

### H-011

**Media · Aprovechamiento del espacio · Resolución 2560×1440**

En Solicitudes el área principal mide 2320 px y el contenido queda centrado con 279–280 px de margen por lado y 380 px vacíos bajo la tabla (a 1920×1080 el margen es 31/32 px). Mediana de la vista ocupada por contenido: 61 % a 2560×1440, 83 % a 1920×1080, 95 % a 1440×900.

Módulos: M02 workspace-shell, M06 solicitudes, M11 capacidad.

Evidencia:

- [EV-VIS-jefe-2560x1440-demanda_solicitudes](evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-2560x1440-demanda_solicitudes.webp)
- [EV-VIS-jefe-2560x1440-activos_capacidad](evidencias/antes/auditoria-visual/resoluciones/EV-VIS-jefe-2560x1440-activos_capacidad.webp)
- `resumen-agregado.md → «Espacio vacío por viewport»`

Recomendación: Revisar el ancho máximo de `PageLayout` `fluid` (1760 px) y el uso de listados en dos columnas o columnas adicionales a partir de 1800 px (`min-[1800px]` ya se usa 5 veces).

Esfuerzo M, riesgo Medio.

### H-012

**Baja · Aprovechamiento del espacio · Pantallas con poca ocupación a 1440×900 (jefe)**

Mi trabajo 42 %, Actividades recurrentes 47 %, Bitácora 37 %, Áreas 38 %, Procesos 34 %. En Mi trabajo, Recurrentes y Bitácora es en parte efecto de que el jefe no tiene tareas ni diarios en los datos de prueba (estado vacío); en Áreas y Procesos la tabla tiene 4 a 5 filas. No se juzga como defecto de diseño sin datos reales.

Módulos: M04 mi-trabajo, M05 actividades-recurrentes, M13 bitacora-semanal, M19 maestras-estructura.

Evidencia:

- [EV-VIS-jefe-mi_trabajo](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-mi_trabajo.webp)
- [EV-VIS-jefe-actividades_recurrentes](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-actividades_recurrentes.webp)
- [EV-VIS-jefe-seguimiento_bitacora](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_bitacora.webp)
- [EV-VIS-jefe-administracion_areas](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_areas.webp)
- `resumen-agregado.md → «Medidas por ruta»`

Recomendación: Volver a medir con datos de volumen realista antes de actuar. Si se confirma, acercar la tarjeta de estado vacío al encabezado y reducir su alto.

Esfuerzo S, riesgo Bajo.

### H-014

**Media · Funcionalidad y permisos · Peticiones que el rol no puede satisfacer**

La interfaz pide datos que el rol no puede ver y deja 403/404 en consola: el integrante recibe 8 errores al abrir la ficha de una solicitud (`users`, `requests/:id/triage`, `priority`, `approval`, `plan`) y 2 403 de `users` en Actividades recurrentes. En total la auditoría contó 71 errores 403 y 16 404 en 598 cargas.

Módulos: M05 actividades-recurrentes, M06 solicitudes.

Evidencia:

- `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__demanda_solicitudes_id`)
- `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__actividades_recurrentes`)
- `resumen-agregado.md → «Consola» y «Peticiones fallidas»`

Recomendación: Condicionar las peticiones a las capacidades de `/me/permissions` que ya conoce el cliente.

Esfuerzo M, riesgo Medio.

### H-015

**Media · Funcionalidad y permisos · Ficha del activo (`/activos/catalogo/[id]`) con líder e integrante**

Con el activo de prueba que el jefe abre sin problema, el líder y el integrante ven «Activo no encontrado» y la API responde 404 a `GET /assets/:id` (2 por carga). Causa no determinada: puede ser el alcance por proceso (comportamiento correcto) o un defecto. Por verificar con un activo del proceso del líder.

Módulos: M15 activos-documentos.

Evidencia:

- `corrida-2/roles/metricas.jsonl` (clave `lider__1440x900__z100__claro__activos_catalogo_id`)
- `corrida-2/roles/metricas.jsonl` (clave `integrante__1440x900__z100__claro__activos_catalogo_id`)
- `resumen-agregado.md → «404 GET /assets/:id (8)»`

Recomendación: Repetir con un activo asociado al proceso del líder. Si el alcance es correcto, el mensaje debería explicar que no tiene acceso en lugar de «no encontrado» (la política de no revelar existencia se mantiene en solicitudes).

Esfuerzo S, riesgo Bajo.

### H-016

**Baja · Rendimiento · Peticiones duplicadas del shell (modo desarrollo)**

`dev/actors`, `assistant/status`, `notifications` y `chat/unread` se piden 2 veces en las 598 cargas; `processes` hasta 3 veces y `capacity/weekly` hasta 4. El modo desarrollo de React duplica efectos, por lo que no se sabe cuánto ocurre en producción.

Módulos: M02 workspace-shell.

Evidencia:

- `resumen-agregado.md → «Peticiones duplicadas»`
- `herramientas/resultados-estaticos.md §6`

Recomendación: Medir en la compilación de producción antes de tocar; si persiste, compartir resultados (hay `listProcesses` en 14 carpetas sin caché).

Esfuerzo M, riesgo Medio.

### H-017
> **Estado: cerrado en la ola 5, PR-C.** «Guardar triage» / «Guardar evaluación» viven una sola vez en la `FormActionBar` pegajosa al pie del formulario, visible sin desplazar a 1366×768. Evidencia: `e2e/ola5-formularios.spec.ts` (describe «PR-C») y `evidencias/despues/ola-5c/README.md`.

**Media · Experiencia de usuario · Triage y Priorización: ubicación de la acción principal**

El botón «Guardar triage» (y «Guardar evaluación») está junto al título, arriba, mientras el campo que determina la acción («Decisión *», Continuar/Devolver/Rechazar) queda a unos 1300 px más abajo en Triage (botón a 188 px y decisión a 1506 px en la captura); en Priorización la justificación está a unos 800 px. Hay que desplazar para decidir y volver arriba para guardar.

Módulos: M07 triage, M08 priorizacion.

Evidencia:

- [EV-VIS-jefe-demanda_triage](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_triage.webp)
- [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp)
- [EV-FLU-02-triage](evidencias/antes/flujos/EV-FLU-02-triage.webp)
- [EV-FLU-03-priorizacion](evidencias/antes/flujos/EV-FLU-03-priorizacion.webp)

Recomendación: Barra de acciones fija al pie de la columna del formulario (ya propuesta en `design-system-desktop.md` §7).

Esfuerzo M, riesgo Bajo.

### H-018
> **Estado: cerrado en la ola 5, PR-C (D-11).** Triage mide 1122 px (antes 1400 en la réplica Linux) a 1440×900 con dos columnas por contenedor; la ficha pasa a panel lateral por contenedor desde 960 px de detalle. Priorización no encoge (gana por la acción al pie y la ficha lateral). Evidencia: `evidencias/despues/ola-5c/README.md`.

**Media · Aprovechamiento del espacio · Triage y Priorización: longitud del formulario**

Triage mide 2044 px y Priorización 1982 px a 1440×900 con una sola columna de 780 px: cuatro selectores «Sin especificar», dos áreas de texto, la ficha de la solicitud repetida debajo del formulario y, en Triage, la «Sugerencia de IA» al final y fuera de la vista. Hay espacio horizontal sin usar.

Módulos: M07 triage, M08 priorizacion.

Evidencia:

- [EV-VIS-jefe-demanda_triage](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_triage.webp)
- [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp)
- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__demanda_triage`)

Recomendación: Formulario en dos columnas desde `lg` (regla de `design-system-desktop.md` §7) y la ficha de la solicitud como panel lateral, no debajo.

Esfuerzo M, riesgo Medio.

### H-019
> **Estado: cerrado en la ola 5, PR-A (D-03).** Aviso «Una nueva evaluación reemplaza la del {fecha}» bajo la leyenda, sin precargar. Evidencia: `e2e/ola5-formularios.spec.ts` y `evidencias/despues/ola-5a/README.md`.

**Media · Experiencia de usuario · Priorización: evaluación vigente frente a formulario vacío**

Con la solicitud PRY-0008 seleccionada la pantalla muestra «Score vigente: 92 P1» y debajo «Detalle de la priorización registrada» (5/5, 4/5…), pero el formulario dice «0 de 8 criterios evaluados» y todas las valoraciones en «Sin evaluar». No queda claro si guardar sobrescribe la evaluación existente. Es una decisión de producto, no se propone cambio de comportamiento.

Módulos: M08 priorizacion.

Evidencia:

- [EV-VIS-jefe-demanda_priorizacion](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_priorizacion.webp)

Recomendación: Decidir con el propietario del producto si el formulario debe precargar la evaluación vigente o indicar «Nueva evaluación reemplaza la de 22 dic 2026».

Esfuerzo S, riesgo Medio.

### H-020

**Cerrado por la ola 3b (BL-102): las cuatro colas de Aprobaciones usan la misma regla. La afirmativa («Aprobar», «Autorizar», «Aprobar cierre») va rellena con icono `Check`, la negativa («Devolver», «Rechazar») va con contorno y el resto va en «…». Línea base visual nueva: `aprobaciones-*`.**

**Media · Sistema de diseño · Aprobaciones: jerarquía de acciones**

La misma decisión se presenta de cuatro formas: «Aprobar» relleno con icono y «Devolver» con contorno (compromisos); «Autorizar» relleno, «Devolver» como texto y menú «…» (planes); «Aprobar»/«Rechazar» solo texto (documentación); «Aprobar cierre»/«Rechazar» solo texto (cierres).

Módulos: M09 aprobaciones.

Evidencia:

- [EV-VIS-jefe-administracion_revision](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_revision.webp)
- [EV-FLU-05-aprobacion](evidencias/antes/flujos/EV-FLU-05-aprobacion.webp)
- [EV-FLU-08-plan-autorizar](evidencias/antes/flujos/EV-FLU-08-plan-autorizar.webp)

Recomendación: Un único patrón: acción afirmativa rellena, negativa con contorno, el resto en «…». Es el pendiente BL-029 de acciones de fila.

Esfuerzo M, riesgo Bajo.

### H-021
**Cerrado por la ola 3a (BL-102): Maestras, Áreas, Procesos, Activos y Equipo usan una acción principal en línea y el resto en «Más acciones».**

**Media · Sistema de diseño · Acciones por fila en Activos y Maestras**

Activos muestra «Editar», «Retirar» y «…» (tres controles por fila); Maestras y Áreas muestran «Editar» y «Desactivar» como texto sin menú; Equipo usa un icono de sobre y «…». No hay una acción principal etiquetada y el resto en el menú.

Módulos: M15 activos-documentos, M19 maestras-estructura.

Evidencia:

- [EV-VIS-jefe-activos_catalogo](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_catalogo.webp)
- [EV-VIS-jefe-administracion_maestras](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_maestras.webp)
- [EV-VIS-jefe-administracion_areas](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_areas.webp)
- [EV-VIS-jefe-gobierno_equipo](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-gobierno_equipo.webp)

Recomendación: Aplicar `RowActions` de forma uniforme (una acción principal y el resto en «…»); pendiente BL-029.

Esfuerzo M, riesgo Bajo.

### H-022

**Baja · Experiencia de usuario · Planificación: estado inicial**

Antes de elegir una solicitud el panel derecho dice «Elige una solicitud de la lista. Aquí verás su ficha y podrás registrar la decisión.»; en Planificación no se registra una decisión, se arma un plan. El 69 % de la vista queda ocupado y el panel mide 80 px en una columna de 780 px.

Módulos: M10 planificacion.

Evidencia:

- [EV-VIS-jefe-seguimiento_plan](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_plan.webp)
- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__seguimiento_plan`)

Recomendación: Texto propio de la pantalla («Elige una solicitud para ver o armar su plan») y, si hay una sola solicitud pendiente, abrirla.

Esfuerzo S, riesgo Bajo.

### H-023

**Media · Calidad visual · Portafolio: textos truncados con espacio libre**

Título («Notificaciones de…», «Migración de…») y responsable («Julio…», «Marta…») salen truncados con elipsis, y el filtro Estado dice «9 selecci…», mientras la columna «Entrega» usa tres líneas. 21 mediciones registran `#portafolio-estado-valor` recortado con `line-clamp-1`. El título es lo que identifica la iniciativa.

Módulos: M12 portafolio-indicadores.

Evidencia:

- [EV-VIS-jefe-seguimiento_portafolio](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_portafolio.webp)
- `resumen-agregado.md → «Desbordamiento y recortes»`

Recomendación: Repartir el ancho: más para el título, menos para «Entrega»; `line-clamp-2` en el título.

Esfuerzo S, riesgo Bajo.

### H-024

**Media · Aprovechamiento del espacio · Capacidad: matriz semanal**

La vista Semanal mide 2236 px para 13 personas y 6 semanas. Cada celda repite porcentaje, chip «Holgura», «h de h» e icono, y el chip «Plantilla por defecto» se repite en 9 filas aunque el aviso superior ya lo dice. El detector de tablas encontró 0 filas (la matriz no es una `table` estándar): su semántica para lectores de pantalla no se verificó.

Módulos: M11 capacidad.

Evidencia:

- [EV-VIS-jefe-activos_capacidad](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-activos_capacidad.webp)
- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__activos_capacidad`)
- [EV-LH-capacidad](evidencias/antes/lighthouse/EV-LH-capacidad.webp)

Recomendación: Mostrar el chip solo cuando cambia de estado respecto a «Holgura», agrupar las personas con plantilla por defecto y revisar `role=grid`/`table` de la matriz.

Esfuerzo M, riesgo Medio.

### H-026
> **Estado: cerrado en la ola 5, PR-A.** Lista con búsqueda y paginación en cliente como único mecanismo; sin selector `#governance-request`. Evidencia: `e2e/ola5-formularios.spec.ts` y `evidencias/despues/ola-5a/`.

**Media · Experiencia de usuario · Controles de gobierno: elegir solicitud**

Dos mecanismos para lo mismo: un selector «Elige una solicitud» y una lista de 12 de 20 solicitudes con «Abrir», más el aviso «Hay 8 más. Búscalas en el selector de arriba». La lista sin paginar corta resultados.

Módulos: M16 controles-gobierno.

Evidencia:

- [EV-VIS-jefe-administracion_frameworks](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_frameworks.webp)

Recomendación: Un solo mecanismo: la lista con búsqueda y paginación (BL-081 ya lo pide para Controles).

Esfuerzo M, riesgo Bajo.

### H-027

**Media · Aprovechamiento del espacio · Ficha de la solicitud (`/demanda/solicitudes/[id]`)**

Mide 3114 px a 1440×900. Las dos columnas quedan desiguales (hueco de unos 250 px bajo «Aprobación / Compromiso» a la izquierda), la etapa 1 repite que sus datos están en la ficha superior, los nombres de fase salen truncados («Análisis y d…», «Construcci…») y los cinco documentos de cierre ocupan 5 tarjetas de unos 120 px. El botón «Solicitar cierre» está deshabilitado y la explicación son cuatro frases pegadas.

Módulos: M06 solicitudes.

Evidencia:

- [EV-VIS-jefe-demanda_solicitudes_id](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-demanda_solicitudes_id.webp)
- [EV-VIS-jefe-seguimiento_portafolio_id](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_portafolio_id.webp)

Recomendación: Colocar «Cierre del proyecto» y «Ejecución» en la columna con espacio, listar los requisitos de cierre en una tabla compacta y mostrar el motivo del botón en una línea.

Esfuerzo M, riesgo Medio.

### H-028

**Media · Funcionalidad y permisos · Cierre: carga de documentos desde la interfaz**

En el paso 17 del flujo la pantalla no completó la carga: `#closure-upload-url` no apareció en 30 s y el paso se hizo por la API. No se sabe si el diálogo abrió sin el selector de modo o no abrió, ni si es un defecto o un selector del script. Ya reflejado en la base de Funcionalidad del módulo.

Módulos: M06 solicitudes.

Evidencia:

- [EV-FLU-17-cierre-documentos](evidencias/antes/flujos/EV-FLU-17-cierre-documentos.webp)
- `flujos/flujos.json (paso 17)`

Recomendación: Reproducir a mano con el botón «Agregar enlace» de cada requisito antes de clasificarlo como defecto.

Esfuerzo S, riesgo Bajo. No resta nota (ya reflejado o fuera de la rúbrica).

### H-029

**Media · Funcionalidad y permisos · Controles GC4/GC5: operación desde la interfaz**

En el paso 16 la pantalla de controles solo se abrió; la preparación hasta «Operativa» se hizo por la API. La interfaz de aprobar, marcar listo y confirmar estabilización no se verificó de punta a punta. Ya reflejado en la base de Funcionalidad.

Módulos: M16 controles-gobierno.

Evidencia:

- [EV-FLU-16-gobierno-gc4-gc5](evidencias/antes/flujos/EV-FLU-16-gobierno-gc4-gc5.webp)
- `flujos/flujos.json (paso 16)`

Recomendación: Recorrer a mano GC4 y GC5 desde la pantalla.

Esfuerzo S, riesgo Bajo. No resta nota (ya reflejado o fuera de la rúbrica).

### H-030

**Media · Experiencia de usuario · Maestras: códigos internos y filtro con botón**

La columna «Catálogo» y «Código» muestran identificadores crudos (`ACTIVITY_CLASS`, `ASSET_TYPE`, `AUTH_PARAM`, `LOGIN_MAX_ATTEMPTS`) sin nombre legible, y el filtro «Catálogo» necesita el botón «Aplicar» mientras los filtros de las demás listas se aplican al elegir. Ya figura como pendiente BL-028.

Módulos: M19 maestras-estructura.

Evidencia:

- [EV-VIS-jefe-administracion_maestras](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-administracion_maestras.webp)

Recomendación: Mostrar el nombre del catálogo (el código en gris) y aplicar el filtro al elegir.

Esfuerzo M, riesgo Bajo.

### H-031

**Baja · Sistema de diseño · Texto de 11 px**

Tamaño de fuente mínimo medido: 11 px en `/aplicaciones`, `/chat` y `/seguimiento/reuniones` (también en móvil); 8 usos de `text-[11px]` y 1 de `text-[10px]` fuera de la escala de `design-system-desktop.md` §1.

Módulos: M02 workspace-shell, M14 reuniones, M21 chat.

Evidencia:

- `resumen-agregado.md → «Medidas por ruta»`
- `herramientas/resultados-estaticos.md §2`

Recomendación: Subir a 12 px, el mínimo de la escala.

Esfuerzo S, riesgo Bajo.

### H-032

**Baja · Accesibilidad · Todas las pantallas con barra superior**

axe-core `region` (moderado): el botón «Chat» de la barra superior queda fuera de un landmark (1 nodo, en las 173 mediciones en claro y las 47 en oscuro).

Módulos: Todos los módulos.

Evidencia:

- `resumen-agregado.md → «Accesibilidad (axe-core)»`
- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__inicio`)

Recomendación: Envolver la barra de acciones del encabezado en un `<nav aria-label="…">` o `role="banner"` adecuado.

Esfuerzo S, riesgo Bajo.

### H-033

**Baja · Accesibilidad · Documentos de cierre (`/administracion/documentos-cierre`)**

axe-core `landmark-unique` (moderado): `section[aria-labelledby="_r_1p_"]` repetido (3 pantallas en claro, 1 en oscuro).

Módulos: M19 maestras-estructura.

Evidencia:

- `corrida-2/roles/metricas.jsonl` (clave `jefe__1440x900__z100__claro__administracion_documentos_cierre`)

Recomendación: Dar un nombre distinto a cada sección.

Esfuerzo S, riesgo Bajo.

### H-034

**Baja · Rendimiento · Logotipo del menú**

La consola advierte que `/brand/svg/wordmark/gibo-wordmark-negativo.svg` se detecta como LCP sin `loading="eager"` (37 ocurrencias en 6 rutas, modo desarrollo).

Módulos: M02 workspace-shell.

Evidencia:

- `resumen-agregado.md → «Consola»`

Recomendación: Añadir `loading="eager"` o `priority` al logotipo.

Esfuerzo S, riesgo Bajo.

### H-035

**Baja · Arquitectura de información · Proyectos (`/seguimiento/proyectos`)**

Pantalla mínima (65 líneas, 32 % de la vista) accesible por URL, sin ítem de menú (retirado) y sin prueba e2e.

Módulos: M12 portafolio-indicadores.

Evidencia:

- [EV-VIS-jefe-seguimiento_proyectos](evidencias/antes/auditoria-visual/principales/EV-VIS-jefe-seguimiento_proyectos.webp)
- `herramientas/cobertura-e2e.mjs`

Recomendación: Decidir si se retira la ruta o se redirige a Portafolio (decisión de producto; no se elimina funcionalidad sin autorización).

Esfuerzo S, riesgo Bajo.

**Estado:** documentado en la ola 6d (ruta conservada, sin ítem de menú). La decisión de retirar o redirigir sigue abierta.

### H-036

**Baja · Arquitectura de información · Dos URL para una pantalla**

`/catalogs` y `/administracion/maestras` montan la misma vista; `/seguimiento/portafolio/[id]` y `/demanda/solicitudes/[id]` montan `FichaView`.

Módulos: M12 portafolio-indicadores, M19 maestras-estructura.

Evidencia:

- `02-inventario-modulos-y-pantallas.md §11 I-02`

Recomendación: Documentar la ruta canónica; no eliminar sin autorización (enlaces antiguos).

Esfuerzo S, riesgo Medio.

**Estado:** documentado en la ola 6d. Rutas canónicas en frontend-pantallas.md («Rutas duplicadas»); no se eliminó ni se redirigió ninguna.

### H-037

**Preparación hecha en la ola 3b (BL-102): `Avatar`, `ProgressBar`/`ProgressCell`, `CodeCell` y `GroupHeading` viven en `components/`, y la regla de paginación está escrita (05 §2.4 y 06 §2.8). La migración de las tablas sigue abierta para la ola 4.**

**Media · Sistema de diseño · Tablas: `DataTable` frente a `ui/table` directo**

`DataTable` en 22 archivos y `ui/table` directo en 19 vistas (Panel, Mi trabajo, Perfil, Recurrentes, Capacidad, historial de Documentos, Áreas, Procesos, Documentos de cierre, Controles, Agentes de IA, Tokens, Indicadores, Ejecución de la ficha, compromisos de Reuniones). Altura de fila medida: 32 px (maestras, auditoría, áreas, procesos), 40 px (solicitudes, activos), 41–52 px (equipo, documentos, revisión) y 71 px (portafolio).

Módulos: M01 acceso-cuenta, M03 inicio, M04 mi-trabajo, M05 actividades-recurrentes, M06 solicitudes, M11 capacidad, M12 portafolio-indicadores, M14 reuniones, M15 activos-documentos, M16 controles-gobierno, M19 maestras-estructura, M20 configuracion-sistema.

Evidencia:

- `herramientas/resultados-estaticos.md §5`
- `resumen-agregado.md → «Medidas por ruta»`

Recomendación: Migrar a `DataTable` por oleadas, empezando por las tablas con más filas.

Esfuerzo L, riesgo Medio.

### H-038

**Media · Sistema de diseño · Tokens: valores arbitrarios fuera de escala**

247 valores arbitrarios de Tailwind (124 distintos; 75 `max-w-[…]`), siete alturas de control (`h-6` a `h-12`), cinco radios con `rounded-lg` 176, `rounded-xl` 146 y `rounded-md` 111 frente a la regla de `rounded-xl`, y 17 sombras fuera de `shadow-card`. No hay clases de paleta cruda (0 de 341 archivos).

Módulos: M02 workspace-shell.

Evidencia:

- `herramientas/resultados-estaticos.md §1 a §3`

Recomendación: Tokenizar anchos y radios en `globals.css` en la fase de sistema de diseño.

Esfuerzo L, riesgo Medio.

### H-039

**Media · Arquitectura frontend (fuera de la rúbrica) · Vistas de más de 1000 líneas**

`plan-view` 1807 líneas y 33 `useState`, `triage-view` 1424, `actas-panel` 1236, `capacidad-view` 1180, `documentos-view` 1015; 17 archivos con más de 15 `useState`.

Módulos: M07 triage, M10 planificacion, M11 capacidad, M14 reuniones, M15 activos-documentos.

Evidencia:

- `herramientas/resultados-estaticos.md §4`

Recomendación: Dividir por responsabilidad en la fase 10 (BL-014), sin reescribir.

Esfuerzo L, riesgo Alto. No resta nota (ya reflejado o fuera de la rúbrica).

### H-040

**Baja · Arquitectura frontend (fuera de la rúbrica) · Componentes duplicados Asistente/Chat**

`ChatThread`, `Composer` y `ConversationList` existen en `components/assistant/` y `components/chat/`; además 9 nombres de componente locales repetidos entre vistas.

Módulos: M21 chat, M22 asistente.

Evidencia:

- `herramientas/resultados-estaticos.md §5`

Recomendación: Extraer el compositor y el hilo comunes solo si el costo lo justifica.

Esfuerzo M, riesgo Medio. No resta nota (ya reflejado o fuera de la rúbrica).

### H-041

**Media · Arquitectura frontend (fuera de la rúbrica) · Datos sin caché compartida**

Sin SWR ni React Query: `listProcesses` se invoca desde 14 carpetas, `listCatalogItems` 8, `listRequests` 8; `GET /processes` se repite hasta 3 veces por carga.

Módulos: M02 workspace-shell.

Evidencia:

- `herramientas/resultados-estaticos.md §6`
- `resumen-agregado.md → «Peticiones duplicadas»`

Recomendación: Evaluar un hook de recurso compartido (`useResource` ya existe en 5 archivos) antes de añadir dependencias.

Esfuerzo L, riesgo Alto. No resta nota (ya reflejado o fuera de la rúbrica).

### H-042

**Baja · Arquitectura frontend (fuera de la rúbrica) · Código sin uso**

`knip`: 1 archivo (`ui/separator.tsx`), 1 dependencia (`@radix-ui/react-separator`), 99 exports y 99 tipos sin uso (con falsos positivos posibles; ver cautelas).

Módulos: M02 workspace-shell.

Evidencia:

- `herramientas/salida-knip-apps-web.txt`

Recomendación: Limpiar en la fase 10 tras comprobar los falsos positivos.

Esfuerzo S, riesgo Medio. No resta nota (ya reflejado o fuera de la rúbrica).

### H-043

**Baja · Arquitectura frontend (fuera de la rúbrica) · Documentación del menú**

El comentario de `navigation.ts:178` y `frontend-pantallas.md` dicen 27 ítems; `NAV_GROUPS` tiene 29.

Módulos: M02 workspace-shell.

Evidencia:

- `apps/web/src/lib/navigation.ts:178`
- `02-inventario-modulos-y-pantallas.md §11 I-01`

Recomendación: Corregir la documentación (fuera de este encargo: `docs/aplicacion` no se toca aquí).

Esfuerzo S, riesgo Bajo. No resta nota (ya reflejado o fuera de la rúbrica).

### H-044

**Baja · Experiencia de usuario · Maestras en solo lectura para líder e integrante**

Líder e integrante abren Maestras y la pantalla lo dice («Solo lectura…»), aunque el servidor no les concede el módulo `admin`. El documento de permisos lo describe así; se deja como decisión de producto.

Módulos: M19 maestras-estructura.

Evidencia:

- [EV-PER-lider__administracion_maestras](evidencias/antes/permisos/EV-PER-lider__administracion_maestras.webp)
- [EV-PER-integrante__administracion_maestras](evidencias/antes/permisos/EV-PER-integrante__administracion_maestras.webp)

Recomendación: Confirmar que es intencional.

Esfuerzo S, riesgo Bajo. No resta nota (ya reflejado o fuera de la rúbrica).

**Estado:** confirmado como intencional, D-05 (solo líder e integrante en solo lectura; prueba e2e/acceso-oleada1.spec.ts). Sin cambio de código ni de permisos.

### H-045

**Media · Experiencia de usuario · Reuniones: formulario «Nueva acta» y «Editar acta»**

«Nueva acta» tiene 33 campos y «Editar acta» 32 en un panel de 560 px que ocupa el 96 % del alto, con un único scroll; «Agregar compromiso» y «Editar» compromiso 11 campos. Tres anchos de superficie en la aplicación (720, 560 y 440 px).

Módulos: M14 reuniones.

Evidencia:

- [EV-VIS-dialogo-seguimiento_reuniones-dlg1](evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-seguimiento_reuniones-dlg1.webp)
- [EV-VIS-dialogo-seguimiento_reuniones-dlg2](evidencias/antes/auditoria-visual/dialogos/EV-VIS-dialogo-seguimiento_reuniones-dlg2.webp)
- `resumen-agregado.md → «Diálogos, paneles y formularios»`

Recomendación: Agrupar en secciones con navegación interna (regla de formularios largos del sistema de diseño) y mover a un segundo paso lo opcional.

Esfuerzo M, riesgo Medio.

> **Estado: cerrado en la ola 5, PR-B (D-11).** Campos agrupados en secciones con navegación interna dentro del diálogo, sin pasos y sin cambiar campos ni datos enviados. Evidencia: `e2e/ola5-formularios.spec.ts` (describe «PR-B») y `evidencias/despues/ola-5b/README.md`.

### H-046

**Baja · Funcionalidad y permisos · Agentes de IA con administrador**

El detector de permisos marcó `/administracion/ia` como «sin acceso» para el administrador aunque el servidor le concede el módulo y la captura muestra la pantalla cargada (tiempo de estabilización de 10,4 s frente a 4,4 s del resto). No se localizó el elemento que contiene «No tienes acceso». No se declara error ni aprobación.

Módulos: M20 configuracion-sistema.

Evidencia:

- [EV-PER-admin__administracion_ia](evidencias/antes/permisos/EV-PER-admin__administracion_ia.webp)
- [EV-VIS-admin-administracion_ia](evidencias/antes/auditoria-visual/roles/EV-VIS-admin-administracion_ia.webp)
- `corrida-2/roles/metricas.jsonl` (clave `admin__1440x900__z100__claro__administracion_ia`)

Recomendación: Inspeccionar el DOM de la ruta con el administrador.

Esfuerzo S, riesgo Bajo. No resta nota (ya reflejado o fuera de la rúbrica).

**Estado:** sin defecto, ola 6d (resultado A). Con el administrador, /administracion/ia se carga completa y main no contiene «No tienes acceso» (e2e/ola6-rutas.spec.ts). El código solo decide forbidden cuando los permisos ya llegaron y no incluyen aiSettings, o cuando la API responde 403; mientras cargan muestra el esqueleto con aria-busy. El jefe sigue viendo el aviso, porque la API le responde 403. No se cambió código.

## Hallazgos propuestos (Ola 0, pendientes de aceptar)

Salen de la revisión de las capturas pendientes ([14](14-revision-capturas-pendientes.md)). No tienen ID H-0XX hasta que se acepten y no entran en el resumen por severidad ni en las notas de 09.

| ID | Módulo | Pantalla | Severidad propuesta | Categoría | Evidencia | Recomendación |
| --- | --- | --- | --- | --- | --- | --- |
| HP-01 | M01 acceso-cuenta | Cambiar contraseña (`/cambiar-contrasena`) | Baja | Arquitectura de información | 14, fila «Cambiar contraseña» | Mostrar el formulario obligatorio sin el menú de módulos, como Inicio de sesión. Confirmar antes en modo `jwt`. |
| HP-02 | M17 auditoria-permisos | Auditoría, filtro «Código del objeto» | Baja | Calidad visual | 14, fila «Auditoría» | Ensanchar el campo o acortar el texto de ejemplo para que se lea completo. |
| HP-03 | M19 maestras-estructura | Documentos de cierre | Baja | Rendimiento | 14, fila «Documentos de cierre» (23,8 s hasta el contenido en `next dev`) | Medir en `next build`; si se repite, revisar las peticiones de la vista. |
| HP-04 | M19 maestras-estructura | Documentos de cierre, «¿Cómo se calcula?» | Baja | Sistema de diseño | 14, fila «Documentos de cierre» | Usar el mismo acordeón con chevrón del resto de pantallas. |
| HP-05 | M20 configuracion-sistema | Configuración SMTP, tabla «Administradores del sistema» | Media | Calidad visual | 14, fila «Configuración SMTP» (columna «Administrador» cortada a 1440×900) | Ajustar las columnas o permitir el desplazamiento horizontal visible dentro de la tarjeta. |
| HP-06 | M20 configuracion-sistema | Tokens de acceso, filtro de estado | Baja | Sistema de diseño | 14, fila «Tokens de acceso» | Usar el `Select` del sistema de diseño. |
| HP-07 | M20 configuracion-sistema | Agentes de IA, tarjeta «Llamadas de IA» | Baja | Calidad visual | 14, fila «Agentes de IA» | Mismo tratamiento que H-023: no truncar con espacio libre. |

## Hallazgos cerrados por la Ola 1

Estado al cierre de la Ola 1 (rama `feat/bl-102-ola-1`). La evidencia «después» está en [15-notas-antes-despues-ola-1.md](15-notas-antes-despues-ola-1.md): axe sin violaciones en las pantallas afectadas, regresión visual con las únicas diferencias previstas (H-031, H-006) y las suites e2e. La calificación de 09 no se recalcula aquí (ola 7).

| ID | Estado | Evidencia «después» |
|----|--------|---------------------|
| H-001 | Cerrado | Bitácora sin `aria-valid-attr-value` (jefe, líder, integrante, administrador) |
| H-002 | Cerrado en la Ola 0 (D-01) | «Líder crear usuario»: 403 con `flujos-por-rol.mjs` |
| H-005 | Cerrado | Mi trabajo, Actividades recurrentes y Portafolio sin `label-content-name-mismatch` |
| H-006 | Cerrado | Mi trabajo con integrante sin `target-size` |
| H-022 | Cerrado | Planificación con texto propio del estado inicial. Abrir la única solicitud pendiente queda fuera: es una regla de comportamiento nueva |
| H-031 | Cerrado | 0 usos de `text-[10px]` y `text-[11px]`; `check:tokens` en 0 para `text-[Npx]` |
| H-032 | Cerrado | `/inicio` sin `region` |
| H-033 | Cerrado | Documentos de cierre sin `landmark-unique` |
| H-034 | Cerrado | `priority` en el wordmark inverso del menú |

## Hallazgos cerrados por la Ola 2b
Estado al cierre del PR 2b (rama `ola2b-estructura-global`). Evidencia en `.agents/tasks/ola2-bl102/evidencia-2b/` y mediciones en [07](07-estructura-global.md) §1. La calificación de 09 no se recalcula aquí (ola 7).

| ID | Estado | Evidencia «después» |
|----|--------|---------------------|
| H-010 | Cerrado | A 1440×900 el menú del jefe no se desplaza en `/demanda/solicitudes`, `/gobierno/auditoria` ni `/administracion/maestras` (787 / 787 px; antes 1035 / 749). A 1366×768 solo se desplazan 12 px en Gobierno y Administración. Sin reagrupar ni renombrar (D-06) |
| H-007 | Cerrado | Las migas salen solo de la ruta: Cuenta en `/perfil` y `/cambiar-contrasena`, Asistente en `/asistente*`, Administración en Maestras para el integrante, Demanda en `/mi-trabajo` del administrador, con el historial en Chat. Pruebas en `e2e/web-lib.spec.ts` y `e2e/shell-navigation.spec.ts` |
| I-10 | Cerrado en la Ola 2a | `before:bg-sidebar-accent-foreground` en el ítem activo; verificado en la 2b |
## Hallazgos cerrados por la Ola 4
Estado al cierre del PR 4d (rama `feat/bl-102-ola4-4d`). Evidencia en `evidencias/despues/ola-4a/` a `ola-4d/` y medición de volumen en [12](12-resultados-de-pruebas-linea-base.md) §3.3. La calificación de 09 no se recalcula aquí (ola 7).

| ID | Estado | Evidencia «después» |
|----|--------|---------------------|
| H-037 | Cerrado | `DataTable` en todas las tablas estándar: `tabla-directa` baja de 42 a 0 en `check:tokens`. Excepciones motivadas con `token-exception`: Días de la semana (E-1), Mi trabajo (E-2) y la matriz semanal de Capacidad (E-3, ola 6a, H-024). Las tablas de una o dos columnas pasan a lista (D-19): Módulos de Mis permisos y las distribuciones del Panel |
| H-023 | Cerrado | Portafolio con el título a dos líneas; títulos recortados de 23 a 0 a 1440×900 (PR 4b) |
| H-030 | Cerrado en parte | Maestras filtra al elegir y muestra el código en gris (PR 4b). El nombre legible del catálogo queda diferido (D-17): exige un campo nuevo en la API |
| H-012 | No se confirma; sin cambios (D-18) | Con datos de volumen la ocupación a 1440×900 es: Mi trabajo 100 %, Actividades recurrentes 100 %, Bitácora 81 %, Áreas 48 % (7 filas) y Procesos 38 % (4 filas). Las cifras bajas de la línea base en Mi trabajo, Recurrentes y Bitácora venían de que el jefe no tenía tareas, actividades ni diarios; Áreas y Procesos son catálogos pequeños sin más filas que mostrar. No se cambió ningún estado vacío |
