# Manifiesto de datos de prueba (entorno de auditoría de UI)

Generado 2026-12-22T06:51:45.238Z desde la API real (localhost:3101). Los conteos se leen de las respuestas de la API con el alcance del jefe de área (ve todo); no son supuestos.

Origen: `datos-prueba/cargar-datos.mjs` (solo API, cabecera `X-Actor-Id`), sobre la base `gibo-audit-db` (puerto 5434) con migraciones y seed del repositorio.

## Usuarios y estructura

- Usuarios: 15 (activos: 14, inactivos: 1).
- Administradores de sistema (flag ADMIN): 2.

Grants activos por rol:

| Rol | Cantidad |
|---|---:|
| INTEGRANTE | 7 |
| LIDER_PROCESO | 7 |
| JEFE_AREA | 6 |
| ADMIN_SISTEMA | 2 |

Usuarios de desarrollo (contraseña del seed solo si se usa el modo jwt; en dev-header se elige con X-Actor-Id): admin@demo.local, jefe@demo.local, lider@demo.local, integrante@demo.local.

- Áreas: 5. Procesos: 4.

## Solicitantes

- Solicitantes registrados: 6 (activos: 5). Sin correo registrado: 0.

## Solicitudes

Total en el alcance del jefe: 20.

Por estado operativo:

| Estado | Cantidad |
|---|---:|
| EN_EJECUCION | 4 |
| REGISTRADA | 3 |
| BACKLOG_PRIORIZADO | 2 |
| EN_PLANIFICACION | 2 |
| CERRADA | 1 |
| COMPROMETIDA | 1 |
| DEVUELTA | 1 |
| EN_ESTABILIZACION | 1 |
| EN_TRIAGE | 1 |
| EN_VALIDACION | 1 |
| LISTA_PARA_LIBERAR | 1 |
| OPERATIVA | 1 |
| RECHAZADA | 1 |

Por decisión de triage vigente:

| Decisión | Cantidad |
|---|---:|
| CONTINUAR | 15 |
| DEVOLVER | 1 |
| RECHAZAR | 1 |

Por banda de prioridad:

| Prioridad | Cantidad |
|---|---:|
| P3 · Planificación ordinaria según capacidad | 6 |
| P2 · Programación en el horizonte cercano | 5 |
| P1 · Primera consideración para compromiso | 3 |

- Con solicitante registrado y correo: 18.
- Con solicitante libre, sin registro ni correo: 2.
- Sin proceso principal: 1.
- Con bloqueo abierto (resumen del portafolio): 1. Vencidas: 5.

## Planes, fases y tareas

- Planes: 11.

Por estado del plan:

| Estado del plan | Cantidad |
|---|---:|
| AUTORIZADO | 9 |
| BORRADOR | 1 |
| EN_AUTORIZACION | 1 |

- Fases: 27. Tareas: 59 (hitos: 4). Dependencias entre tareas: 33.

Tareas por estado:

| Estado de la tarea | Cantidad |
|---|---:|
| TERMINADA | 30 |
| POR_HACER | 21 |
| EN_CURSO | 5 |
| EN_REVISION | 2 |
| BLOQUEADA | 1 |

- Tareas atrasadas (fin anterior a hoy y no terminadas): 4.
- Tareas terminadas: 30.
- Periodos de restricción (proyecto y tareas): 3 (abiertos: 2).
- Notas de bitácora en las líneas de tiempo de los proyectos: 15.

## Capacidad

- Plantilla de horario por defecto: 40 h semanales. Personas con horario propio: 4 de 13 en alcance.
- Festivos y medios días en la ventana 2026-11-22 a 2027-04-21: 7 (medios días: 2).
- Disponibilidades mensuales (2026-12 y 2027-01): 14.
- Asignaciones de horas: 16.

Estado de carga del mes 2026-12:

| Estado | Cantidad |
|---|---:|
| OK | 6 |
| SIN_DISPONIBILIDAD | 6 |
| SOBRECARGA | 1 |


## Reuniones y compromisos

Reuniones: 6.

| Estado del acta | Cantidad |
|---|---:|
| BORRADOR | 3 |
| COMPLETADO | 3 |

Compromisos: 9.

| Estado del compromiso | Cantidad |
|---|---:|
| EN_CURSO | 6 |
| ARCHIVADO | 1 |
| BLOQUEADO | 1 |
| COMPLETADO | 1 |

- Compromisos vencidos y abiertos: 3.

## Bitácora diaria y reporte semanal

Diarios: 12.

| Estado del diario | Cantidad |
|---|---:|
| REVISADO | 5 |
| BORRADOR | 4 |
| ENVIADO | 3 |

Reportes semanales: 6.

| Estado del semanal | Cantidad |
|---|---:|
| BORRADOR | 2 |
| ENVIADO | 2 |
| REVISADO | 2 |


## Actividades recurrentes

Definiciones: 6 (pausadas: 1).

Ocurrencias por estado:

| Estado | Cantidad |
|---|---:|
| PENDIENTE | 5 |
| COMPLETADA | 1 |
| EN_CURSO | 1 |


## Activos, documentos y cierres

Activos: 20.

| Estado del activo | Cantidad |
|---|---:|
| ACTIVO | 17 |
| BORRADOR | 2 |
| RETIRADO | 1 |

Documentos: 22.

| Estado del documento | Cantidad |
|---|---:|
| VIGENTE | 13 |
| PENDIENTE_APROBACION | 4 |
| BORRADOR | 2 |
| RECHAZADO | 2 |
| ARCHIVADA | 1 |

Por tipo de contenido de la versión vigente: {"ENLACE":18,"TEXTO":4}.

- Documentos requeridos para el cierre: 6 (base: 5, por proceso: 1).
- Cierres pendientes de aprobación: 1. Proyectos cerrados: 1.

## Chat

Conversaciones distintas: 9.

| Tipo | Cantidad |
|---|---:|
| CANAL PRIVADO | 4 |
| DIRECTO | 3 |
| CANAL PUBLICO | 1 |
| GRUPO | 1 |


## Notificaciones

- admin@demo.local: 0 en la bandeja visible; no leídas en total: 0
- jefe@demo.local: 30 en la bandeja visible; no leídas en total: 85
- lider@demo.local: 30 en la bandeja visible; no leídas en total: 58
- integrante@demo.local: 30 en la bandeja visible; no leídas en total: 51

## Limitaciones conocidas

- POST /requesters exige un correo válido (400): no se pueden crear solicitantes registrados sin correo. Los solicitantes sin correo se representan con solicitudes de solicitante libre (requesterName/requesterArea sin requesterId).
- Envío del acta por correo (POST /meetings/{id}/send-minutes) no se ejecuta: no hay SMTP configurado en el entorno aislado (y no debe haberlo).
- Actividades recurrentes: la API solo genera ocurrencias futuras y el marcado de vencidas lo hace un cron (desactivado en este entorno); no hay ocurrencias VENCIDA ni histórico de cumplimiento. Sí hay pendientes, una en curso y una completada.
- Carga de archivos no disponible sin almacenamiento S3 (no se conecta en este entorno): POST /documents/upload -> 503. Los documentos de cierre de este conjunto son enlaces.
- El asistente del portal no está disponible en este entorno (El asistente no está configurado en este ambiente.); no se crean conversaciones del asistente. Usa el chat entre personas.
- Almacenamiento S3 no conectado: no hay archivos subidos (evidencias de tareas, archivos de documentos, guías de requisitos, adjuntos de ocurrencias). Los documentos y evidencias del conjunto son enlaces.
- No existe operación en la API que lleve una solicitud al estado `RETIRADA`; ninguna solicitud queda en ese estado.
- El estado `BLOQUEADA` de solicitud es un indicador transversal (bloqueo), no un estado operativo: se muestra como indicador en las solicitudes bloqueadas.
- Sin SMTP: no se envían correos (actas, invitaciones, restablecimientos).

## Pasos que fallaron durante la carga

Ninguno.
