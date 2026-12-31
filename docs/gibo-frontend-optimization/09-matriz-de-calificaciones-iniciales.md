# 09. Matriz de calificaciones iniciales
> Nota de la ola 4 (BL-102, PR 4d): estas calificaciones son las iniciales y no se recalculan hasta la ola 7. La ola 4 cierra H-037, H-023 y H-030 (con el nombre legible del catálogo diferido por D-17) y no confirma H-012; ver [08](08-matriz-de-hallazgos.md) «Hallazgos cerrados por la Ola 4» y [12](12-resultados-de-pruebas-linea-base.md) §3.3. La ola 5 (PR-A, PR-B y PR-C) cierra H-017, H-018, H-019, H-026 y H-045 (ver 08 y evidencias/despues/ola-5a, ola-5b y ola-5c); las calificaciones tampoco se recalculan hasta la ola 7.


Rúbrica de la sección 16 del encargo: calidad visual 20 %, experiencia de usuario 20 %, organización y arquitectura de información 15 %, consistencia del sistema de diseño 15 %, funcionalidad 10 %, aprovechamiento del espacio 10 %, accesibilidad 5 % y rendimiento 5 %. Objetivo: 95/100 por módulo. Ningún módulo se aprueba con errores críticos de funcionalidad, accesibilidad, seguridad o permisos.

## Resultado

| Módulo | VIS 20 | UX 20 | IA 15 | SD 15 | FUN 10 | ESP 10 | ACC 5 | REN 5 | Total | Veredicto |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [M01 Acceso y cuenta](modulos/acceso-cuenta.md) | 88 | 88 | 78 | 83 | 85 | 88 | 88 | 85 | **85,3** | No aprobado: 85,3 < 95 |
| [M02 Workspace y estructura global (menú, barra superior, errores)](modulos/workspace-shell.md) | 92 | 92 | 77 | 85 | 90 | 87 | 88 | 81 | **87,3** | No aprobado: 87,3 < 95 |
| [M03 Inicio (Panel del área)](modulos/inicio.md) | 92 | 92 | 92 | 87 | 90 | 92 | 88 | 100 | **91,3** | No aprobado: 91,3 < 95 |
| [M04 Mi trabajo (y detalle de tarea)](modulos/mi-trabajo.md) | 92 | 82 | 82 | 87 | 100 | 90 | 68 | 97 | **87,4** | No aprobado: 87,4 < 95 |
| [M05 Actividades recurrentes](modulos/actividades-recurrentes.md) | 92 | 92 | 92 | 87 | 80 | 90 | 78 | 85 | **88,8** | No aprobado: 88,8 < 95 |
| [M06 Solicitudes (bandeja y ficha)](modulos/solicitudes.md) | 92 | 87 | 92 | 87 | 85 | 82 | 88 | 100 | **88,8** | No aprobado: 88,8 < 95 |
| [M07 Triage](modulos/triage.md) | 92 | 87 | 92 | 92 | 100 | 87 | 88 | 85 | **90,8** | No aprobado: 90,8 < 95 |
| [M08 Priorización](modulos/priorizacion.md) | 92 | 82 | 92 | 92 | 100 | 87 | 88 | 85 | **89,8** | No aprobado: 89,8 < 95 |
| [M09 Aprobaciones](modulos/aprobaciones.md) | 92 | 92 | 92 | 87 | 100 | 92 | 88 | 85 | **91,5** | No aprobado: 91,5 < 95 |
| [M10 Planificación](modulos/planificacion.md) | 92 | 90 | 92 | 92 | 100 | 92 | 88 | 96 | **92,4** | No aprobado: 92,4 < 95 |
| [M11 Capacidad](modulos/capacidad.md) | 92 | 92 | 92 | 87 | 90 | 82 | 88 | 80 | **89,3** | No aprobado: 89,3 < 95 |
| [M12 Portafolio, Indicadores y Proyectos](modulos/portafolio-indicadores.md) | 87 | 87 | 88 | 87 | 90 | 92 | 78 | 100 | **88,2** | No aprobado: 88,2 < 95 |
| [M13 Bitácora y Reporte semanal](modulos/bitacora-semanal.md) | 92 | 87 | 92 | 92 | 90 | 90 | 68 | 85 | **89,1** | No aprobado: error crítico abierto (H-001) |
| [M14 Reuniones y compromisos](modulos/reuniones.md) | 92 | 87 | 92 | 85 | 90 | 92 | 88 | 85 | **89,2** | No aprobado: 89,2 < 95 |
| [M15 Activos y Documentos](modulos/activos-documentos.md) | 92 | 92 | 92 | 82 | 80 | 92 | 88 | 85 | **88,8** | No aprobado: 88,8 < 95 |
| [M16 Controles de gobierno](modulos/controles-gobierno.md) | 92 | 82 | 92 | 87 | 85 | 92 | 88 | 85 | **88** | No aprobado: 88,0 < 95 |
| [M17 Auditoría y Mis permisos](modulos/auditoria-permisos.md) | 88 | 83 | 88 | 88 | 90 | 88 | 88 | 100 | **87,8** | No aprobado: 87,8 < 95 |
| [M18 Equipo y permisos](modulos/equipo.md) | 92 | 92 | 92 | 92 | 70 | 92 | 88 | 85 | **89,3** | No aprobado: error crítico abierto (H-002) |
| [M19 Maestras y estructura (Áreas, Procesos, Solicitantes, Documentos de cierre)](modulos/maestras-estructura.md) | 92 | 82 | 80 | 82 | 90 | 90 | 86 | 100 | **86,4** | No aprobado: 86,4 < 95 |
| [M20 Configuración del sistema (SMTP, Tokens de acceso, Agentes de IA)](modulos/configuracion-sistema.md) | 88 | 88 | 78 | 83 | 90 | 88 | 88 | 85 | **85,8** | No aprobado: 85,8 < 95 |
| [M21 Chat](modulos/chat.md) | 92 | 92 | 92 | 90 | 100 | 92 | 88 | 85 | **92** | No aprobado: 92,0 < 95 |
| [M22 Asistente del portal](modulos/asistente.md) | 88 | 88 | 88 | 88 | 85 | 88 | 88 | 85 | **87,6** | No aprobado: 87,6 < 95 |

Promedio simple de los 22 módulos: 88,9. Módulos aprobados: 0. Módulos con error crítico abierto: M13, M18.

Siglas: VIS visual, UX experiencia de usuario, IA arquitectura de información, SD sistema de diseño, FUN funcionalidad, ESP espacio, ACC accesibilidad, REN rendimiento.

## Cómo se calificó

La nota de cada criterio es una base más las deducciones de los hallazgos de [08](08-matriz-de-hallazgos.md) que afectan al módulo en ese criterio. No hay ajustes manuales: cambiar una nota exige cambiar un hallazgo o una base con su evidencia.

| Elemento | Regla |
| --- | --- |
| Deducción por hallazgo | Crítica 20, Alta 10, Media 5, Baja 2, sobre el criterio al que pertenece el hallazgo. Los hallazgos de «Arquitectura frontend» y los marcados «0» no restan |
| Base de VIS, UX, IA, SD y ESP | 92 si la captura de la pantalla principal fue revisada; 88 si solo hay métricas. Es un techo inicial: para llegar a 95 hace falta la comparación antes/después de las fases de implementación (la rúbrica pide justificar con evidencias verificables y no hay aún una línea «después») |
| Base de FUN | 100 si el flujo principal de escritura se completó por la interfaz (flujos EV-FLU); 90 si solo se verificó la carga y la lectura; 85 si el flujo pasó por la API (UI→API), no se verificó o hay errores propios de carga |
| Base de ACC | 90 para todos: axe-core cubre una parte de WCAG; no se probó teclado ni lector de pantalla |
| Base de REN | Puntuación de rendimiento de Lighthouse en producción cuando existe; 85 sin medición propia. Los CLS y las caídas ya están contados ahí, no se restan dos veces |
| Veredicto | «No aprobado» si hay un hallazgo crítico abierto, sin importar el total; si no, si el total es menor de 95 |

Estos ceilings son de procedimiento y no afirman que cada pantalla sea mediocre: dicen qué se puede demostrar hoy. Las notas finales usarán la misma rúbrica con la evidencia «después» y capturas revisadas pantalla por pantalla.

## Justificación por módulo y criterio

### M01 · Acceso y cuenta (85,3)

No aprobado: 85,3 < 95. Detalle completo en [el informe del módulo](modulos/acceso-cuenta.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Organización y arquitectura de información | 78 | Base 88: la captura no se revisó una a una, solo las métricas − 10 ([H-007](08-matriz-de-hallazgos.md#h-007), Alta) = 78 |
| Consistencia del sistema de diseño | 83 | Base 88: la captura no se revisó una a una, solo las métricas − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 83 |
| Funcionalidad | 85 | Base 85: Las 5 rutas públicas y `/perfil` cargan sin errores; el envío de los formularios, el 429, la sesión expirada, el correo y el cambio forzado no se probaron (el entorno usa `dev-header`, sin `/login` real, y no hay SMTP). «Crear token» solo se abrió. |
| Aprovechamiento del espacio | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M02 · Workspace y estructura global (menú, barra superior, errores) (87,3)

No aprobado: 87,3 < 95. Detalle completo en [el informe del módulo](modulos/workspace-shell.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 77 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 ([H-007](08-matriz-de-hallazgos.md#h-007), Alta) − 5 ([H-010](08-matriz-de-hallazgos.md#h-010), Media) = 77 |
| Consistencia del sistema de diseño | 85 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-031](08-matriz-de-hallazgos.md#h-031), Baja) − 5 ([H-038](08-matriz-de-hallazgos.md#h-038), Media) = 85 |
| Funcionalidad | 90 | Base 90: Menú y barra cargan en las 598 mediciones sin excepciones; se comprobó la visibilidad del menú por rol (jefe, líder e integrante coinciden con el servidor). Error de ruta, 404 y error global no se provocaron. |
| Aprovechamiento del espacio | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-011](08-matriz-de-hallazgos.md#h-011), Media) = 87 |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 81 | Base 85: Sin medición propia del shell; el logotipo dispara la advertencia de LCP (H-034). − 2 ([H-016](08-matriz-de-hallazgos.md#h-016), Baja) − 2 ([H-034](08-matriz-de-hallazgos.md#h-034), Baja) = 81 |

### M03 · Inicio (Panel del área) (91,3)

No aprobado: 91,3 < 95. Detalle completo en [el informe del módulo](modulos/inicio.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 87 |
| Funcionalidad | 90 | Base 90: Carga con jefe, líder e integrante sin errores de consola; con el administrador muestra el aviso de sin acceso. Los clics en «Requiere tu atención» no se probaron. |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 100 | Base 100: Lighthouse producción: 100 (3 corridas), LCP 185 ms, CLS 0. |

### M04 · Mi trabajo (y detalle de tarea) (87,4)

No aprobado: 87,4 < 95. Detalle completo en [el informe del módulo](modulos/mi-trabajo.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 ([H-003](08-matriz-de-hallazgos.md#h-003), Alta) = 82 |
| Organización y arquitectura de información | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 ([H-007](08-matriz-de-hallazgos.md#h-007), Alta) = 82 |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 87 |
| Funcionalidad | 100 | Base 100: Flujo con la interfaz: empezar tarea (paso 9), bloquear con motivo (10), desbloquear (12), enviar a revisión con evidencia (13) y aceptar en «Por aprobar» (14), todos OK. |
| Aprovechamiento del espacio | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-012](08-matriz-de-hallazgos.md#h-012), Baja) = 90 |
| Accesibilidad | 68 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 10 ([H-005](08-matriz-de-hallazgos.md#h-005), Alta) − 10 ([H-006](08-matriz-de-hallazgos.md#h-006), Alta) − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 68 |
| Rendimiento | 97 | Base 97: Lighthouse producción: 97 (94/97/97), CLS 0,101. |

### M05 · Actividades recurrentes (88,8)

No aprobado: 88,8 < 95. Detalle completo en [el informe del módulo](modulos/actividades-recurrentes.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 87 |
| Funcionalidad | 80 | Base 85: Solo carga y pestañas; no hay ocurrencias vencidas en los datos y no se probaron la definición, completar ocurrencia ni el calendario. El integrante recibe 2 errores 403 de `users`. − 5 ([H-014](08-matriz-de-hallazgos.md#h-014), Media) = 80 |
| Aprovechamiento del espacio | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-012](08-matriz-de-hallazgos.md#h-012), Baja) = 90 |
| Accesibilidad | 78 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 10 ([H-005](08-matriz-de-hallazgos.md#h-005), Alta) − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 78 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M06 · Solicitudes (bandeja y ficha) (88,8)

No aprobado: 88,8 < 95. Detalle completo en [el informe del módulo](modulos/solicitudes.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-004](08-matriz-de-hallazgos.md#h-004), Media) = 87 |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 87 |
| Funcionalidad | 85 | Base 90: Registrar solicitud (paso 1), solicitar el cierre (19) y reenviar se hicieron por la interfaz; la carga de documentos de cierre desde la ficha no se completó (paso 17, H-028). − 5 ([H-014](08-matriz-de-hallazgos.md#h-014), Media) = 85 |
| Aprovechamiento del espacio | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-011](08-matriz-de-hallazgos.md#h-011), Media) − 5 ([H-027](08-matriz-de-hallazgos.md#h-027), Media) = 82 |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 100 | Base 100: Lighthouse producción de la bandeja: 100, LCP 434 ms, CLS 0,037; la ficha no se midió. |

### M07 · Triage (90,8)

No aprobado: 90,8 < 95. Detalle completo en [el informe del módulo](modulos/triage.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-017](08-matriz-de-hallazgos.md#h-017), Media) = 87 |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 100 | Base 100: Decidir el triage con la interfaz (paso 2): Continuar, proceso y activo, estado EN_TRIAGE. |
| Aprovechamiento del espacio | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-018](08-matriz-de-hallazgos.md#h-018), Media) = 87 |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M08 · Priorización (89,8)

No aprobado: 89,8 < 95. Detalle completo en [el informe del módulo](modulos/priorizacion.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-017](08-matriz-de-hallazgos.md#h-017), Media) − 5 ([H-019](08-matriz-de-hallazgos.md#h-019), Media) = 82 |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 100 | Base 100: Evaluar los ocho criterios con la interfaz (paso 3): estado BACKLOG_PRIORIZADO. |
| Aprovechamiento del espacio | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-018](08-matriz-de-hallazgos.md#h-018), Media) = 87 |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M09 · Aprobaciones (91,5)

No aprobado: 91,5 < 95. Detalle completo en [el informe del módulo](modulos/aprobaciones.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-020](08-matriz-de-hallazgos.md#h-020), Media) = 87 |
| Funcionalidad | 100 | Base 100: Aprobar el compromiso (paso 5), autorizar el plan (8), aprobar 6 documentos de cierre (18) y aprobar el cierre (20) con la interfaz; el líder no ve «Aprobar» (paso 4). |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M10 · Planificación (92,4)

No aprobado: 92,4 < 95. Detalle completo en [el informe del módulo](modulos/planificacion.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-022](08-matriz-de-hallazgos.md#h-022), Baja) = 90 |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 100 | Base 100: Crear plan, fase y tarea con responsable, fechas y 8 h (paso 6) y enviar a autorización (7) con la interfaz. |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 96 | Base 96: Lighthouse producción: 96 (3 corridas), CLS 0,117. |

### M11 · Capacidad (89,3)

No aprobado: 89,3 < 95. Detalle completo en [el informe del módulo](modulos/capacidad.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 87 |
| Funcionalidad | 90 | Base 90: La matriz semanal carga con jefe, líder, integrante y administrador; el paso 15 es una comprobación débil (el nombre ya estaba por los datos) y no se probó asignar ni definir horarios. |
| Aprovechamiento del espacio | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-011](08-matriz-de-hallazgos.md#h-011), Media) − 5 ([H-024](08-matriz-de-hallazgos.md#h-024), Media) = 82 |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 80 | Base 80: Lighthouse producción: 80 (80/80/80), CLS 0,479; 8659 nodos DOM. |

### M12 · Portafolio, Indicadores y Proyectos (88,2)

No aprobado: 88,2 < 95. Detalle completo en [el informe del módulo](modulos/portafolio-indicadores.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-023](08-matriz-de-hallazgos.md#h-023), Media) = 87 |
| Experiencia de usuario | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-004](08-matriz-de-hallazgos.md#h-004), Media) = 87 |
| Organización y arquitectura de información | 88 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-035](08-matriz-de-hallazgos.md#h-035), Baja) − 2 ([H-036](08-matriz-de-hallazgos.md#h-036), Baja) = 88 |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 87 |
| Funcionalidad | 90 | Base 90: Portafolio, su ficha e Indicadores cargan con jefe, líder e integrante sin errores; el bloqueo se ve en el proyecto (paso 11, comprobación débil). Sin filtros ni escritura probados. |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 78 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 10 ([H-005](08-matriz-de-hallazgos.md#h-005), Alta) − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 78 |
| Rendimiento | 100 | Base 100: Lighthouse producción de Portafolio: 100, CLS 0,034; la traza de Indicadores no tiene tareas de más de 50 ms (máximo 24 ms). |

### M13 · Bitácora y Reporte semanal (89,1)

No aprobado: error crítico abierto (H-001). Detalle completo en [el informe del módulo](modulos/bitacora-semanal.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-004](08-matriz-de-hallazgos.md#h-004), Media) = 87 |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 90 | Base 90: Registrar un diario con la interfaz (paso 23). El reporte semanal, el historial de versiones y las sugerencias no se probaron. |
| Aprovechamiento del espacio | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-012](08-matriz-de-hallazgos.md#h-012), Baja) = 90 |
| Accesibilidad | 68 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 20 ([H-001](08-matriz-de-hallazgos.md#h-001), Crítica) − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 68 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M14 · Reuniones y compromisos (89,2)

No aprobado: 89,2 < 95. Detalle completo en [el informe del módulo](modulos/reuniones.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-045](08-matriz-de-hallazgos.md#h-045), Media) = 87 |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 85 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-031](08-matriz-de-hallazgos.md#h-031), Baja) − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 85 |
| Funcionalidad | 90 | Base 90: Cargan Actas, Compromisos y Mis compromisos con jefe, líder e integrante; no se probó crear, cerrar, enviar acta ni registrar duración (sin SMTP). |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M15 · Activos y Documentos (88,8)

No aprobado: 88,8 < 95. Detalle completo en [el informe del módulo](modulos/activos-documentos.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-021](08-matriz-de-hallazgos.md#h-021), Media) − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 82 |
| Funcionalidad | 80 | Base 85: Catálogo y Documentos cargan con jefe; la ficha del activo da 404 al líder y al integrante (H-015) y el administrador recibe 403. Alta, edición, publicación y versiones no se probaron. − 5 ([H-015](08-matriz-de-hallazgos.md#h-015), Media) = 80 |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M16 · Controles de gobierno (88)

No aprobado: 88,0 < 95. Detalle completo en [el informe del módulo](modulos/controles-gobierno.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-004](08-matriz-de-hallazgos.md#h-004), Media) − 5 ([H-026](08-matriz-de-hallazgos.md#h-026), Media) = 82 |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 87 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 87 |
| Funcionalidad | 85 | Base 85: La pantalla de controles solo se abrió en el flujo; GC4/GC5 se prepararon por la API (paso 16, H-029). |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M17 · Auditoría y Mis permisos (87,8)

No aprobado: 87,8 < 95. Detalle completo en [el informe del módulo](modulos/auditoria-permisos.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 83 | Base 88: la captura no se revisó una a una, solo las métricas − 5 ([H-004](08-matriz-de-hallazgos.md#h-004), Media) = 83 |
| Organización y arquitectura de información | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Consistencia del sistema de diseño | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Funcionalidad | 90 | Base 90: Ambas cargan con jefe, líder e integrante (alcance propio) sin errores; el integrante pudo leer la auditoría por la API (200, esperado 200 o 403). «Ver cambio» no se probó. |
| Aprovechamiento del espacio | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 100 | Base 100: Lighthouse producción de Auditoría: 100, LCP 438 ms, CLS 0,023; Mis permisos sin medir. |

### M18 · Equipo y permisos (89,3)

No aprobado: error crítico abierto (H-002). Detalle completo en [el informe del módulo](modulos/equipo.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Funcionalidad | 70 | Base 90: La lista de 15 usuarios y los roles asignados cargan con el jefe; «Nuevo usuario» abre un panel de 440×297 px con 2 campos. Crear, asignar rol, reenviar invitación y exigir cambio no se probaron por la interfaz. − 20 ([H-002](08-matriz-de-hallazgos.md#h-002), Crítica) = 70 |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M19 · Maestras y estructura (Áreas, Procesos, Solicitantes, Documentos de cierre) (86,4)

No aprobado: 86,4 < 95. Detalle completo en [el informe del módulo](modulos/maestras-estructura.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-004](08-matriz-de-hallazgos.md#h-004), Media) − 5 ([H-030](08-matriz-de-hallazgos.md#h-030), Media) = 82 |
| Organización y arquitectura de información | 80 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 10 ([H-007](08-matriz-de-hallazgos.md#h-007), Alta) − 2 ([H-036](08-matriz-de-hallazgos.md#h-036), Baja) = 80 |
| Consistencia del sistema de diseño | 82 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 5 ([H-021](08-matriz-de-hallazgos.md#h-021), Media) − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 82 |
| Funcionalidad | 90 | Base 90: Las seis pantallas cargan con jefe; los diálogos de alta y edición de Maestras, Áreas, Procesos y Solicitantes abren (4–7 campos, 440 px) sin violaciones de axe. Guardar, desactivar y validar no se probaron. |
| Aprovechamiento del espacio | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-012](08-matriz-de-hallazgos.md#h-012), Baja) = 90 |
| Accesibilidad | 86 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) − 2 ([H-033](08-matriz-de-hallazgos.md#h-033), Baja) = 86 |
| Rendimiento | 100 | Base 100: Lighthouse producción de Maestras: 100, LCP 191 ms, CLS 0. |

### M20 · Configuración del sistema (SMTP, Tokens de acceso, Agentes de IA) (85,8)

No aprobado: 85,8 < 95. Detalle completo en [el informe del módulo](modulos/configuracion-sistema.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Organización y arquitectura de información | 78 | Base 88: la captura no se revisó una a una, solo las métricas − 10 ([H-007](08-matriz-de-hallazgos.md#h-007), Alta) = 78 |
| Consistencia del sistema de diseño | 83 | Base 88: la captura no se revisó una a una, solo las métricas − 5 ([H-037](08-matriz-de-hallazgos.md#h-037), Media) = 83 |
| Funcionalidad | 90 | Base 90: Con el administrador las tres pantallas cargan sin errores; con el jefe, líder e integrante responden «No tienes acceso a esta pantalla» (verificado con jefe, líder e integrante). Guardar SMTP, prueba de envío, revocar token y editar agentes no se probaron. |
| Aprovechamiento del espacio | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia; Agentes de IA tarda 10,4 s en estabilizarse frente a 4,4 s del resto (modo desarrollo). |

### M21 · Chat (92)

No aprobado: 92,0 < 95. Detalle completo en [el informe del módulo](modulos/chat.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Experiencia de usuario | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Organización y arquitectura de información | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Consistencia del sistema de diseño | 90 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después − 2 ([H-031](08-matriz-de-hallazgos.md#h-031), Baja) = 90 |
| Funcionalidad | 100 | Base 100: Enviar un mensaje a una persona (paso 21) y verlo recibido (22) con la interfaz. |
| Aprovechamiento del espacio | 92 | Base 92: captura de la pantalla principal revisada; techo inicial sin comparación antes/después |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

### M22 · Asistente del portal (87,6)

No aprobado: 87,6 < 95. Detalle completo en [el informe del módulo](modulos/asistente.md).

| Criterio | Nota | Justificación |
| --- | ---: | --- |
| Calidad visual | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Experiencia de usuario | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Organización y arquitectura de información | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Consistencia del sistema de diseño | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Funcionalidad | 85 | Base 85: No evaluable en gran parte: el asistente no está configurado en el entorno aislado y no hay conversaciones; `/asistente/[id]` no se pudo medir. |
| Aprovechamiento del espacio | 88 | Base 88: la captura no se revisó una a una, solo las métricas |
| Accesibilidad | 88 | Base 90: axe-core automatizado; teclado y lector de pantalla no probados − 2 ([H-032](08-matriz-de-hallazgos.md#h-032), Baja) = 88 |
| Rendimiento | 85 | Base 85: Sin medición propia. |

## Qué no se evaluó y limita las notas

- No se ejecutó prueba de teclado ni de lector de pantalla; la nota de accesibilidad no supera 90.
- Flujos de rechazo, devolución, carga de archivos, correo y asistente de IA: sin S3, SMTP ni IA en el entorno aislado.
- Lighthouse solo en 8 pantallas con el rol jefe y en escritorio; el resto de módulos usa 85 en Rendimiento.
- Playwright MCP y Chrome DevTools MCP no estuvieron disponibles; la inspección se hizo con los scripts de `herramientas/`.
