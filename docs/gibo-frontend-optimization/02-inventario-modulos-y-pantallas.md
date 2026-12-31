# 02. Inventario de módulos y pantallas de GIBO

Fase 1 del encargo (`00-encargo-original.md`, secciones 5 y 17). Este documento inventaría lo que existe hoy en `apps/web`, sin modificar código. La columna **Estado de revisión** se completó con la auditoría visual (fase 2): ver [03-diagnostico-inicial.md](03-diagnostico-inicial.md) y [08-matriz-de-hallazgos.md](08-matriz-de-hallazgos.md). Ninguna ruta figura como «Aprobada»: ninguna nota inicial llega a 95 ([09](09-matriz-de-calificaciones-iniciales.md)).

- Base del inventario: rama `feat/gibo-frontend-auditoria`, partiendo de `origin/main` (`dbfc5eb`, BL-099 entrega A).
- Fuentes: `apps/web/src/app` (árbol de archivos), `apps/web/src/lib/navigation.ts`, `apps/web/src/components`, `apps/api/src/modules/auth/module-matrix.ts` (`MODULE_MATRIX`), `apps/api/src/modules/auth/capability-matrix.ts`, `docs/aplicacion/frontend-pantallas.md`, `docs/aplicacion/autenticacion-autorizacion.md`, steering `25-marca-gibo.md`, `docs/design/*` y `docs/plan-mejora/README.md`.
- Todo lo que este inventario afirma sale de leer el código o de ejecutar los scripts de `herramientas/`. Lo que depende de ver la aplicación en ejecución (aspecto, medidas, comportamiento) se marca como pendiente de la fase 2.
- Resultados de las herramientas estáticas: [`herramientas/resultados-estaticos.md`](herramientas/resultados-estaticos.md).

## 1. Resumen

| Concepto | Valor | Cómo se obtuvo |
| --- | --- | --- |
| Rutas (`page.tsx`) | **49** | `herramientas/inventario-rutas.mjs` recorre el árbol y lista cada `page.tsx` |
| De ellas: rutas que renderizan una pantalla | 45 | 49 menos 4 redirecciones |
| Redirecciones | 4 (`/`, `/seguimiento/compromisos`, `/seguimiento/novedades`, `/activos/catalogo/[id]/historial`) | lectura de cada `page.tsx` |
| Rutas con segmento dinámico (`[id]`) | 5 (`/asistente/[id]`, `/demanda/solicitudes/[id]`, `/seguimiento/portafolio/[id]`, `/activos/catalogo/[id]`, `/activos/catalogo/[id]/historial`) | árbol de archivos |
| Archivos especiales de Next | `layout.tsx` (raíz y `chat/`), `error.tsx`, `global-error.tsx`, `not-found.tsx` | árbol de archivos |
| Ítems del menú | **29**, en 8 grupos (2 aplicaciones y 2 grupos transversales) | `NAV_GROUPS` en `navigation.ts` |
| Claves de módulo (`ModuleKey`) | 29 | `MODULE_LABELS`; coinciden con `MODULE_MATRIX` |
| Roles | 4: `ADMIN`, `JEFE_AREA`, `LIDER_PROCESO`, `INTEGRANTE` | `role-code.ts`, `module-matrix.ts` |
| Capacidades de negocio (Mis permisos) | 20 | `CAPABILITY_CATALOG` |
| Archivos `.tsx` en `apps/web/src` | 341 (76 465 líneas) | `herramientas/analisis-estatico.mjs` |
| Pruebas e2e (Playwright) | 60 specs | `e2e/*.spec.ts` |

Rutas fuera del menú: **20 de 49** (la lista completa está en §4 y se verifica con el script).

### 1.1 Cómo reproducir las cifras

```text
node docs/gibo-frontend-optimization/herramientas/inventario-rutas.mjs        # rutas, menú y cruce con la documentación
node docs/gibo-frontend-optimization/herramientas/permisos-por-pantalla.mjs   # módulos y roles que aparecen en el código de cada carpeta
node docs/gibo-frontend-optimization/herramientas/cobertura-e2e.mjs           # specs e2e que mencionan cada ruta
node docs/gibo-frontend-optimization/herramientas/analisis-estatico.mjs       # métricas estáticas (JSON)
```

Resultado del cruce de `inventario-rutas.mjs` (ejecutado sobre este árbol):

- `page.tsx` encontrados: 49. Ítems del menú sin `page.tsx`: ninguno.
- `page.tsx` sin fila en `frontend-pantallas.md`: `/chat` (documentado en una sección aparte, no en tabla) y `/seguimiento/portafolio/[id]` (documentado dentro de la fila de Portafolio).
- Filas de `frontend-pantallas.md` sin `page.tsx`: ninguna.

## 2. Tecnologías y librerías

Fuente: `apps/web/package.json`, `apps/web/next.config.ts`, `apps/web/components.json`, `globals.css`.

| Capa | Tecnología | Notas |
| --- | --- | --- |
| Framework | Next.js 16.4.3 (App Router), React 19.3, TypeScript 5.9 estricto | Páginas delgadas que delegan en `*-view.tsx` (cliente); `params` asíncrono |
| Estilos | Tailwind CSS 4.3 (`@tailwindcss/postcss`), `tw-animate-css`, tokens CSS en `globals.css` (171 variables, 310 líneas) | Sin `tailwind.config`: tokens con `@theme`/variables y `@custom-variant` (`dark`, `rail`) |
| Componentes base | Radix UI (dialog, dropdown-menu, label, select, separator, slot, switch, tabs, tooltip), `class-variance-authority`, `clsx`, `tailwind-merge`, estilo shadcn/ui | `ui/` tiene 20 archivos |
| Iconos | `lucide-react` 1.52 | |
| Notificaciones | `sonner` (toasts) | |
| Tema | `next-themes` (claro «Lienzo Claro», oscuro «Dark Tech») | |
| Markdown | `react-markdown` + `remark-gfm` | Documentos, asistente |
| Tipografía | Inter (variable) y Montserrat (variable), autoalojadas (`app/fonts`) | |
| Datos | Cliente tipado `@plantilla-portales/api-client` (openapi-typescript), `lib/api-client.ts` + un módulo por dominio en `lib/` | Sin SWR ni React Query: `useResource` (5 usos) y `useEffect` + funciones de `lib/` (58 archivos). Ver §11 |
| Tiempo real | `fetch` directo con SSE en `lib/assistant.ts` y `lib/chat.ts` | Únicos dos `fetch` fuera del cliente tipado |
| Gráficos | No hay librería de gráficos: barras y tarjetas propias (`StatTile`, `UtilizationBar`, `TaskProgress`, `BudgetProgress`) | Relevante para la fase de visualización de datos |
| Calendario | Propio (grilla mensual de Actividades recurrentes, matriz semanal de Capacidad) | Sin librería externa |
| Pruebas | Playwright (`e2e/`, 60 specs) y `node --test`; Jest en la API | No hay Storybook ni regresión visual |
| Lint | ESLint 9 + `eslint-config-next`, `--max-warnings 0` | No hay Stylelint |
| Seguridad web | CSP y cabeceras en `next.config.ts`; cookie `portal_session` `HttpOnly`; `X-Portal-Csrf: 1` | Regla transversal `15-reglas-transversales.md` |

Modo de autenticación: `jwt` (cookie de sesión, `RouteGuard` con redirección a `/login`) o `dev-header` (selector de actor de desarrollo, sin guard). Los dos modos hay que cubrirlos en la fase 2 (el segundo es el que sirve para recorrer los roles con datos de prueba).

## 3. Roles, módulos y capacidades

### 3.1 Roles

| Código | Nombre visible | Alcance |
| --- | --- | --- |
| `ADMIN` | Administrador | Rol de sistema: configuración técnica (SMTP, tokens, agentes de IA, áreas, procesos, solicitantes) y chat |
| `JEFE_AREA` | Jefe de área | Todo el área: aprueba, define, administra Maestras y equipo |
| `LIDER_PROCESO` | Líder de proceso | Su proceso: triage, priorización, planificación, revisión de tareas |
| `INTEGRANTE` | Integrante | Ejecuta tareas, registra bitácora; ve las solicitudes de sus procesos y las que creó |

Los roles se acumulan por unión (`allowedModulesFor`). Alcance de solicitudes: `RequestScopeService` (jefe y líder ven todas las no eliminadas; el integrante, las de sus procesos y las que creó).

### 3.2 `MODULE_MATRIX` frente a rutas

Marca ✓ = el rol tiene el módulo. El menú se filtra por esta matriz; el control real es el del servidor.

| Módulo (`moduleKey`) | Etiqueta | ADMIN | JEFE | LÍDER | INTEG. | Rutas que lo usan |
| --- | --- | :-: | :-: | :-: | :-: | --- |
| `dashboard` | Panel del área | | ✓ | ✓ | ✓ | `/inicio` |
| `assigned` | Mi trabajo | | ✓ | ✓ | ✓ | `/mi-trabajo`; activa también `/seguimiento/tareas` |
| `task` | Detalle de tareas | | ✓ | ✓ | ✓ | `/seguimiento/tareas` (sin ítem de menú) |
| `recurring` | Actividades recurrentes | ✓ | ✓ | ✓ | ✓ | `/actividades-recurrentes` |
| `requests` | Solicitudes | | ✓ | ✓ | ✓ | `/demanda/solicitudes`, `/demanda/solicitudes/[id]` |
| `triage` | Triage | | ✓ | ✓ | | `/demanda/triage` |
| `priority` | Priorización | | ✓ | ✓ | | `/demanda/priorizacion` |
| `review` | Aprobaciones | | ✓ | ✓ | | `/administracion/revision` |
| `plan` | Planificación | | ✓ | ✓ | | `/seguimiento/plan` |
| `capacity` | Capacidad | | ✓ | ✓ | ✓ | `/activos/capacidad` |
| `portfolio` | Portafolio | | ✓ | ✓ | ✓ | `/seguimiento/portafolio`, `/seguimiento/portafolio/[id]` |
| `demandOverview` | Indicadores | | ✓ | ✓ | | `/demanda/resumen` |
| `project` | Proyectos | | ✓ | ✓ | ✓ | `/seguimiento/proyectos` (sin ítem de menú) |
| `log` | Bitácora y reporte semanal | | ✓ | ✓ | ✓ | `/seguimiento/bitacora`, `/seguimiento/semanal` |
| `meeting` | Reuniones y compromisos | | ✓ | ✓ | ✓ | `/seguimiento/reuniones` |
| `asset` | Activos | | ✓ | ✓ | ✓ | `/activos/catalogo`, `/activos/catalogo/[id]` |
| `docs` | Documentos | | ✓ | ✓ | ✓ | `/activos/documentos`; pestaña Documentos de la ficha del activo |
| `chat` | Chat | ✓ | ✓ | ✓ | ✓ | `/chat` (y el chat del shell) |
| `frameworks` | Controles de gobierno | | ✓ | ✓ | ✓ | `/administracion/frameworks` |
| `audit` | Auditoría | | ✓ | ✓ | ✓ (alcance propio) | `/gobierno/auditoria` |
| `permissions` | Mis permisos | | ✓ | ✓ | ✓ | `/gobierno/mis-permisos` |
| `team` | Equipo y permisos | | ✓ | | | `/gobierno/equipo` |
| `admin` | Maestras | | ✓ | | | `/administracion/maestras`, `/catalogs` |
| `areas` | Áreas | ✓ | ✓ | | | `/administracion/areas` |
| `processesAdmin` | Procesos | ✓ | ✓ | | | `/administracion/procesos` |
| `requesters` | Solicitantes | ✓ | ✓ | | | `/administracion/solicitantes` |
| `closureRequirements` | Documentos de cierre | | ✓ | ✓ | ✓ | `/administracion/documentos-cierre` (define solo el jefe) |
| `systemSettings` | Configuración del sistema | ✓ | | | | `/administracion/configuracion-smtp`, `/administracion/tokens-acceso` |
| `aiSettings` | Agentes de IA | ✓ | | | | `/administracion/ia` |

Observaciones verificables en el código:

- `MODULE_LABELS` (web) y `MODULE_MATRIX` (API) tienen las mismas 29 claves; el orden de declaración difiere.
- El ADMIN no tiene `dashboard`, `requests` ni ninguna pantalla de Demanda: su entrada es `getDefaultHomeHref` (primera pantalla visible, p. ej. Áreas).
- La web aplica además reglas de rol dentro de las vistas (no solo módulo): `isJefe`, `canApproveTasks`, `canManage`, `canEditSchedule`, `isAdmin`. Ver §4.2 y `herramientas/permisos-por-pantalla.mjs`.

### 3.3 Capacidades de negocio (`CAPABILITY_CATALOG`, 20)

Explicadas al usuario en `/gobierno/mis-permisos`. Cada una es una acción, no una pantalla; la interfaz las usa para habilitar o deshabilitar controles con `DisabledReason`.

| Grupo | Capacidad | Roles | Ámbito |
| --- | --- | --- | --- |
| Demanda | `request.create` Registrar solicitudes | los de `requests` (J, L, I) | Proceso |
| Demanda | `request.triage` Decidir el triage | J, L | Proceso |
| Demanda | `request.prioritize` Evaluar la prioridad | J, L | Proceso |
| Demanda | `request.approve` Aprobar solicitudes priorizadas (sola o en lote) | J | Área |
| Ejecución | `plan.manage` Armar y enviar el plan | J, L | Proceso |
| Ejecución | `plan.authorize` Autorizar o devolver un plan | J, L (módulo `review`) | Área |
| Ejecución | `task.execute` Ejecutar y reportar tareas | J, L, I | Proceso |
| Ejecución | `task.review` Aceptar o devolver tareas en revisión | J, L | Proceso |
| Ejecución | `capacity.schedule.manage` Definir horarios | J, L (plantilla y festivos: J) | Proceso |
| Seguimiento | `log.record` Bitácora, reporte semanal y reuniones | J, L, I | Proceso |
| Gobierno | `gate.manage` Gestionar controles | J, L | Proceso |
| Gobierno | `closure.approve` Aprobar el cierre | J | Área |
| Conocimiento | `asset.manage` Gestionar activos | J | Área |
| Conocimiento | `document.review` Aprobar documentos | J | Área |
| Conocimiento | `closure.requirements.manage` Definir documentos de cierre | J | Área |
| Administración | `team.manage` Invitar y gestionar el equipo | J | Área |
| Administración | `admin.catalogs` Editar Maestras | J | Área |
| Administración | `admin.structure` Áreas, procesos y solicitantes | A, J | Área |
| Administración | `system.settings` Configurar el sistema | A | Sistema |
| Comunicación | `chat.channel.public.create` Crear canales públicos | J, L | Área |

## 4. Inventario de rutas (49)

Leyenda de **Estado de revisión** (se actualiza en las fases siguientes; ningún valor distinto de «Pendiente» se escribe sin evidencia en `evidencias/`):

| Valor | Significado |
| --- | --- |
| Pendiente | Inventariada; sin auditoría visual |
| Auditada | Recorrida en ejecución, con capturas y hallazgos registrados |
| Con hallazgos | Auditada y con hallazgos abiertos |
| No evaluable | No se pudo evaluar; el motivo va en la misma celda |
| Aprobada | Calificación inicial/final ≥ 95/100 con evidencia, sin errores críticos |

Columnas: **Menú** es el grupo del menú y la aplicación (Demanda, Chat o transversal). **Acceso** es el módulo requerido y los roles que lo tienen (J jefe, L líder, I integrante, A administrador; «sesión» = basta con estar autenticado). **e2e** es el número de specs que mencionan la ruta (heurística de `cobertura-e2e.mjs`). **Líneas** es la suma de líneas `.ts/.tsx` de la carpeta de la ruta (sin subcarpetas).

### 4.1 Tabla maestra

| # | Ruta | Pantalla | Tipo | Menú | Acceso | e2e | Líneas | Estado de revisión |
| ---: | --- | --- | --- | --- | --- | ---: | ---: | --- |
| 1 | `/` | Raíz | Redirección a `/inicio` | No | sesión | 0 | 199 (incluye `layout`, `error`, etc.) | No evaluable: redirección sin medición propia (no figura en las 598 mediciones); verificada solo por lectura de `page.tsx` |
| 2 | `/login` | Inicio de sesión | Pública, sin shell | No | pública | 7 | 281 | Con hallazgos (H-032): carga y axe medidos; envío del formulario no evaluable (entorno `dev-header`, sin `/login` real) |
| 3 | `/olvide-contrasena` | Recuperar contraseña | Pública, sin shell | No | pública | 1 | 155 | Auditada: carga y axe medidos; envío no evaluable (sin SMTP) |
| 4 | `/restablecer-contrasena` | Restablecer contraseña | Pública, sin shell | No | pública (`?token=`) | 1 | 41 | Auditada: carga y axe medidos; flujo con token no evaluable |
| 5 | `/activar-cuenta` | Activar cuenta | Pública, sin shell | No | pública (`?token=`) | 1 | 42 | Auditada: carga y axe medidos; flujo con token no evaluable |
| 6 | `/cambiar-contrasena` | Cambiar contraseña (obligatorio) | Sin shell; solo con `mustChangePassword` | No | sesión | 2 | 272 | Auditada: carga y axe medidos; cambio forzado no evaluable (requiere modo `jwt`) |
| 7 | `/aplicaciones` | Inicio del workspace | Pantalla | No (logo y selector) | sesión | 2 | 325 | Con hallazgos (H-031): carga y capturas en 4 roles; sin Lighthouse |
| 8 | `/perfil` | Mi perfil y tokens de acceso | Pantalla | No (menú de usuario) | sesión | 1 | 426 | Con hallazgos (H-007, H-037): «Crear token» abre sin violaciones; no se creó ni revocó |
| 9 | `/asistente` | Asistente: historial | Pantalla | No (panel y botón del shell) | sesión | 1 | 8 | No evaluable en parte: carga medida con 4 roles; sin asistente configurado ni conversaciones |
| 10 | `/asistente/nueva` | Asistente: conversación nueva | Pantalla | No | sesión | 0 | 8 | No evaluable en parte: carga medida con 4 roles; sin asistente configurado |
| 11 | `/asistente/[id]` | Asistente: conversación | Detalle dinámico | No | sesión | 1 | 17 | No evaluable: no hay conversaciones y el asistente no está configurado |
| 12 | `/chat` | Chat de GIBO | Pantalla (app Chat) | Chat › Conversaciones | `chat`: A, J, L, I | 5 | 112 | Con hallazgos (H-031): flujo de enviar y recibir OK por la interfaz (EV-FLU-21, EV-FLU-22) |
| 13 | `/inicio` | Panel del área | Pantalla | Demanda › (entrada) | `dashboard`: J, L, I | 11 | 489 | Auditada: sin hallazgos propios; Lighthouse 100; hallazgos globales H-010, H-032 |
| 14 | `/mi-trabajo` | Mi trabajo | Pantalla | Demanda › (entrada) | `assigned`: J, L, I | 11 | 3 519 | Con hallazgos (H-003, H-005, H-006, H-007, H-009, H-012): flujo OK por la interfaz |
| 15 | `/actividades-recurrentes` | Actividades recurrentes | Pantalla | Demanda › (entrada) | `recurring`: A, J, L, I | 6 | 3 568 | Con hallazgos (H-005, H-012, H-014): pestañas Calendario, Gestión y Cumplimiento no evaluadas |
| 16 | `/demanda/solicitudes` | Solicitudes | Pantalla | Demanda › Demanda | `requests`: J, L, I | 19 | 1 325 | Con hallazgos (H-004, H-011): flujo de registro y cierre OK por la interfaz |
| 17 | `/demanda/solicitudes/[id]` | Detalle de la solicitud (ficha) | Detalle dinámico | No (se llega desde Solicitudes) | `requests`: J, L, I | 11 | 3 101 | Con hallazgos (H-014, H-027, H-028): carga de documentos de cierre no completada por la interfaz |
| 18 | `/demanda/triage` | Triage | Pantalla | Demanda › Demanda | `triage`: J, L | 9 | 1 720 | Con hallazgos (H-017, H-018): flujo OK por la interfaz |
| 19 | `/demanda/priorizacion` | Priorización | Pantalla | Demanda › Demanda | `priority`: J, L | 6 | 645 | Con hallazgos (H-017, H-018, H-019): flujo OK por la interfaz |
| 20 | `/administracion/revision` | Aprobaciones | Pantalla | Demanda › Demanda | `review`: J, L (aprobar solicitudes: J) | 8 | 1 445 | Con hallazgos (H-020): flujo OK por la interfaz en 5 pasos |
| 21 | `/seguimiento/plan` | Planificación | Pantalla | Demanda › Ejecución | `plan`: J, L | 13 | 5 018 | Con hallazgos (H-009, H-022): flujo OK por la interfaz; tabla y Kanban no evaluados |
| 22 | `/activos/capacidad` | Capacidad | Pantalla con 4 vistas | Demanda › Ejecución | `capacity`: J, L, I | 7 | 5 761 | Con hallazgos (H-008, H-011, H-024): rendimiento 80 en Lighthouse |
| 23 | `/seguimiento/portafolio` | Portafolio | Pantalla | Demanda › Ejecución | `portfolio`: J, L, I | 7 | 871 | Con hallazgos (H-005, H-023) |
| 24 | `/seguimiento/portafolio/[id]` | Detalle de la iniciativa | Detalle dinámico (misma ficha que #17, bajo Portafolio) | No | `portfolio`: J, L, I | 1 | 18 | Con hallazgos (H-027): misma ficha que la ruta 17; con el integrante y el líder carga sin error |
| 25 | `/demanda/resumen` | Indicadores | Pantalla | Demanda › Ejecución | `demandOverview`: J, L | 2 | 468 | Auditada: sin hallazgos propios; la traza no muestra tareas largas |
| 26 | `/seguimiento/bitacora` | Bitácora | Pantalla | Demanda › Seguimiento | `log`: J, L, I | 6 | 3 598 | Con hallazgos (H-001 crítico, H-012): no aprobable hasta corregir ARIA |
| 27 | `/seguimiento/semanal` | Reporte semanal | Pantalla | Demanda › Seguimiento | `log`: J, L, I | 4 | 1 063 | Con hallazgos (H-004): alta y edición del reporte no evaluadas |
| 28 | `/seguimiento/reuniones` | Reuniones y compromisos | Pantalla | Demanda › Seguimiento | `meeting`: J, L, I | 7 | 5 878 | Con hallazgos (H-031, H-045): acta con IA y envío por correo no evaluables |
| 29 | `/seguimiento/tareas` | Detalle de la tarea (`?taskId=`) | Detalle por parámetro | No (activa «Mi trabajo») | `assigned`/`task`: J, L, I | 3 | 1 340 | Con hallazgos (H-005, H-006): sin `taskId` redirige a Mi trabajo; panel de detalle no medido |
| 30 | `/seguimiento/proyectos` | Proyectos (placeholder) | Pantalla mínima | No (retirado del menú) | `project`: J, L, I | 0 | 65 | Con hallazgos (H-035): placeholder sin menú ni prueba e2e |
| 31 | `/activos/catalogo` | Activos | Pantalla | Demanda › Activos y conocimiento | `asset`: J, L, I (editar: J) | 4 | 1 128 | Con hallazgos (H-021): alta y edición abren sin violaciones; no se guardó |
| 32 | `/activos/catalogo/[id]` | Ficha del activo | Detalle dinámico | No (activa «Activos») | `asset`: J, L, I | 1 | 848 | Con hallazgos (H-015): con líder e integrante responde «Activo no encontrado» |
| 33 | `/activos/documentos` | Documentos | Pantalla | Demanda › Activos y conocimiento | `docs`: J, L, I | 4 | 1 796 | Auditada: sin hallazgos propios (22 filas de 52 px); editor y versiones no evaluados |
| 34 | `/administracion/frameworks` | Controles de gobierno | Pantalla | Gobierno › Controles | `frameworks`: J, L, I | 2 | 1 535 | Con hallazgos (H-004, H-026, H-029) |
| 35 | `/gobierno/auditoria` | Auditoría | Pantalla | Gobierno › Auditoría | `audit`: J, L, I (alcance propio) | 9 | 898 | Auditada: sin hallazgos propios; Lighthouse 100; «Ver cambio» no evaluado |
| 36 | `/gobierno/mis-permisos` | Mis permisos | Pantalla | Gobierno › Mis permisos | `permissions`: J, L, I | 1 | 289 | Con hallazgos (H-004): administrador la abre sin tenerla en su menú |
| 37 | `/gobierno/equipo` | Equipo y permisos | Pantalla | Administración › Equipo y permisos | `team`: J | 3 | 1 337 | Con hallazgos (H-002 crítico de permisos en la API): no aprobable hasta decidirlo |
| 38 | `/administracion/maestras` | Maestras | Pantalla (reutiliza la vista de `/catalogs`) | Administración › Maestras | `admin`: J | 2 | 12 | Con hallazgos (H-004, H-030, H-044): Lighthouse 100 |
| 39 | `/catalogs` | Maestras (ruta operativa original) | Pantalla | No (activa «Maestras») | `admin`: J edita; otros roles, solo lectura según doc | 5 | 774 | Con hallazgos (H-036): misma vista que la ruta 38 |
| 40 | `/administracion/areas` | Áreas | Pantalla | Administración › Áreas | `areas`: A, J | 2 | 617 | Con hallazgos (H-012, H-021) |
| 41 | `/administracion/procesos` | Procesos | Pantalla | Administración › Procesos | `processesAdmin`: A, J | 2 | 826 | Con hallazgos (H-012) |
| 42 | `/administracion/solicitantes` | Solicitantes | Pantalla | Administración › Solicitantes | `requesters`: A, J | 3 | 709 | Auditada: sin hallazgos propios (51 % de la vista, 6 filas de 32 px) |
| 43 | `/administracion/documentos-cierre` | Documentos de cierre | Pantalla | Administración › Documentos de cierre | `closureRequirements`: J, L, I consultan; J define | 3 | 1 169 | Con hallazgos (H-033) |
| 44 | `/administracion/configuracion-smtp` | Configuración SMTP y administradores | Pantalla | Administración › Configuración SMTP | `systemSettings`: A | 2 | 690 | Auditada: con administrador carga sin errores; guardar y probar envío no evaluables (sin SMTP) |
| 45 | `/administracion/tokens-acceso` | Tokens de acceso (todas las personas) | Pantalla | Administración › Tokens de acceso | `systemSettings`: A | 1 | 360 | Auditada: con administrador carga sin errores; revocar no evaluado |
| 46 | `/administracion/ia` | Agentes de IA | Pantalla | Administración › Agentes de IA | `aiSettings`: A | 3 | 2 141 | Con hallazgos (H-046): tarda 10,4 s en estabilizarse; credenciales y presupuesto no evaluados |
| 47 | `/seguimiento/compromisos` | (Compromisos, ruta antigua) | Redirección a `/seguimiento/reuniones?tab=compromisos` | No (activa «Reuniones») | = reuniones | 0 | 10 | Auditada: redirección verificada con los cuatro roles |
| 48 | `/seguimiento/novedades` | (Novedades, retirada) | Redirección a `/seguimiento/bitacora` | No | = bitácora | 1 | 9 | Con hallazgos (H-001): hereda el defecto crítico de Bitácora |
| 49 | `/activos/catalogo/[id]/historial` | (Historial del activo, ruta antigua) | Redirección a `/activos/catalogo/[id]?tab=solicitudes` | No | = ficha | 0 | 17 | Auditada: redirección verificada con los cuatro roles |

Recuento por tipo: 4 redirecciones (#1, #47, #48, #49); 5 rutas con segmento dinámico (#11, #17, #24, #32, #49); 1 detalle por parámetro de consulta (#29); 5 rutas sin menú lateral ni el resto del shell (#2 a #6: login, recuperar, restablecer, activar y cambio obligatorio de contraseña); 6 rutas cuyo `page.tsx` solo monta un componente compartido o un placeholder (#9, #10, #11, #24, #30, #38). Las 45 restantes de las 49 menos 4 redirecciones renderizan una pantalla.

Rutas sin ninguna mención en e2e (heurística): `/`, `/asistente/nueva`, `/activos/catalogo/[id]/historial`, `/seguimiento/compromisos`, `/seguimiento/proyectos`.

### 4.2 Contenido interno de cada ruta

Pestañas, vistas internas, modales (`Dialog`), paneles laterales (`Sheet`/paneles), formularios y estados especiales. «Estados» enumera los que el código o `frontend-pantallas.md` declaran; su calidad real se juzga en la fase 2 (sección 12 del encargo).

| Ruta | Pestañas / vistas internas | Modales y diálogos | Paneles laterales | Formularios | Estados especiales declarados |
| --- | --- | --- | --- | --- | --- |
| `/login` | — | — | — | Usuario y contraseña (`login-form`) | Carga de sesión, sesión expirada (`?expired=1`), `429` con cuenta atrás y botón deshabilitado, error de credenciales, `next` seguro |
| `/olvide-contrasena` | — | — | — | Correo | Mensaje genérico que no revela la cuenta |
| `/restablecer-contrasena`, `/activar-cuenta` | — | — | — | `SetPasswordForm` compartido (nueva contraseña y confirmación) | Token ausente/vencido, política de contraseña (`GET /auth/password-policy`), inicio de sesión automático al terminar |
| `/cambiar-contrasena` | — | — | — | Actual, nueva, confirmación | Cambio forzado (`mustChangePassword`), `403 PASSWORD_CHANGE_REQUIRED`, «Cerrar sesión» como salida |
| `/aplicaciones` | Tarjeta/rejilla de apps; «Accesos del workspace» | — | — | — | Cargando, sin usuario (dev-header), error con Reintentar, sin aplicaciones habilitadas, app «Próximamente» (Service Desk, atenuada) |
| `/perfil` | Cuenta · Tokens de acceso | Crear token (nombre y duración 30/90/180/365 días), revocar con confirmación | — | Crear token | Token mostrado una sola vez, límite de duración |
| `/asistente*` | Historial · conversación | Texto de adjunto (`attachment-text-dialog`), confirmar eliminación | `AssistantPanel` (panel del shell, `Sheet`) | Compositor con adjuntos e imágenes | Vacío con 5 preguntas sugeridas, streaming, detener/reintentar, fuentes expandibles, propuestas de acción (`proposal-card`), modo simulado (`simulation-badge`), asistente no disponible |
| `/chat` | Lista de conversaciones · hilo · detalle | Nueva conversación, añadir miembros, renombrar, explorar canales | `details-panel`; hilo en `Sheet` en móvil | Compositor, editor de mensaje, menciones, selector de personas | Banner de conexión, mensajes sin leer, canales públicos/privados, `interactiveWidget` para teclado virtual |
| `/inicio` | «Requiere tu atención» · distribución por estado y prioridad · indicadores | — | — | — | Sin acceso al panel (admin), `403` frente a error de red, «Todo al día», valores en cero plegados |
| `/mi-trabajo` | Vista Lista («Mi día») / Tablero (5 columnas) · colas plegables: Por aprobar, Actividades recurrentes, Compromisos, Documentos de cierre pendientes | Bloquear con motivo, «Antes de enviar a revisión», aprobar en lote, completar ocurrencia | Detalle de tarea en `Sheet` (`?taskId=`) | Avance y estado en línea; evidencia | Cargando/vacío/error por sección, «Espera aprobación», «Proyecto cerrado», predecesoras pendientes, tarjetas móviles |
| `/actividades-recurrentes` | Qué me toca (no admin) · Calendario · Gestión (J/A) · Cumplimiento (J/A) | Definición (alta/edición con vista previa de fechas), Completar ocurrencia (archivos y horas), detalle de ocurrencia | `compliance-panel` (inline) | Definición de actividad; completar | `displayStatus` (Programada, Pendiente, En curso, Vence hoy, Vencida, Completada, Completada tarde, Cancelada), agenda móvil, administrador sin «Qué me toca» |
| `/demanda/solicitudes` | Bandeja con filtros múltiples (Estado, Proceso, Prioridad) | Nueva/editar solicitud; crear solicitante y crear área anidados; reenviar a triage (en la ficha) | — | `solicitud-form-dialog` (título, solicitante, dueño, fecha objetivo, resultado esperado, justificación desde Comprometida) | Paginado en servidor, «Sin proceso aún», aviso «Falta el correo del solicitante», edición deshabilitada con motivo, tarjetas móviles |
| `/demanda/solicitudes/[id]` | Stepper de 7 etapas · Ejecución (solo lectura) · Cierre del proyecto · Bitácora del proyecto | Cargar documento de cierre, confirmar reenvío a triage, solicitar/decidir/reabrir cierre | `closure-panel` | Cierre, carga archivo o enlace | Devuelta (banda con motivo), cierre con documentos requeridos y progreso, `#cierre`, sin plan, error de Ejecución aislado |
| `/demanda/triage` | Bandeja de pendientes · formulario de decisión | Crear activo se enlaza a Activos (no se crea aquí) | `asset-base-panel`; panel «Sugerencia de IA» | Activo base, clasificación, proceso principal, procesos que intervienen, responsable, decisión (Continuar/Devolver/Rechazar con motivo ≥ 10) | Sin solicitud elegida, IA apagada, motivo obligatorio, responsable dependiente del proceso |
| `/demanda/priorizacion` | Bandeja · evaluación de 8 criterios | Confirmación | — | Criterios ponderados | Sin valores por defecto, score y banda P1 a P4 |
| `/administracion/revision` | Compromisos · Planes por autorizar · Documentación · Cierres | `devolver-dialog`, confirmaciones, aprobar en lote | — | Motivo de devolución | Vacíos en una línea, un solo «Actualizar», tarjetas móviles con acciones en el pie |
| `/seguimiento/plan` | Fases y tareas · Tabla / Kanban · resumen · guía | Fase, tarea, participantes, bloqueo con motivo, enviar a revisión/autorización, importar/exportar Excel | `plan-guide-panel`; detalle de tarea en `Sheet` | Fase, tarea, responsable, avance, estado | Bloqueo de edición según estado del plan, bandeja sin solicitud, errores por fila al importar, dependencias |
| `/activos/capacidad` | `?vista=` Semanal (J/L), Mi semana, Horarios (J/L), Mensual | Asignación, disponibilidad, excepción (festivo/medio día/otro), horario (propio/plantilla) | `detalle-semana-sheet` | Horario por día, excepciones | Sobrecarga, barras de utilización, alertas, «Cómo se calcula» |
| `/seguimiento/portafolio` | Tira de alertas (contadores clicables) · tabla | — | — | Búsqueda y filtros múltiples | 7 columnas, leyenda P1 a P4, tarjetas móviles, enlace a ficha |
| `/demanda/resumen` | Indicadores por periodo | — | — | Rango de fechas | Sin placeholders «dato futuro» |
| `/seguimiento/bitacora` | Mis diarios · Equipo (J/L) · detalle del diario | Diario, actividad (clasificación, horas, proyecto), historial de versiones | `sugerencias-panel`; detalle en `Sheet` | Diario, actividad | Borrador/Enviado/Revisado/Devuelto, cobertura persona × día, sugerencias de IA |
| `/seguimiento/semanal` | Lista · detalle por secciones | Alta/edición de borrador | — | Secciones del reporte | Borrador, enviado como solo lectura, rechazo de semana futura |
| `/seguimiento/reuniones` | Actas · Compromisos · Mis compromisos abiertos | Reunión, compromiso, bloquear compromiso, enviar acta, registrar duración | `acta-ia-panel`, `actas-panel`, `compromisos-panel` | Reunión (participantes, agenda), compromiso, duración | Acta con IA (previa), envío de acta por correo, vencido, tarjetas móviles |
| `/seguimiento/tareas` | Resumen · Bitácora · Historial · Evidencia | Bloquear con motivo, enviar a revisión | (el mismo detalle se abre como panel desde Mi trabajo y Planificación) | Avance, estado, responsable, evidencia | Sin `taskId` redirige a Mi trabajo, proyecto cerrado, dependencias |
| `/seguimiento/proyectos` | — | — | — | — | Placeholder sin menú |
| `/activos/catalogo` | Listado | Alta/edición de activo | — | `activo-form-dialog` | Crear/editar solo el jefe, estados Borrador/Activo/Retirado, tarjetas móviles |
| `/activos/catalogo/[id]` | `?tab=` Resumen · Solicitudes · Documentos | Editar, Activar/Retirar/Recuperar | — | — | Pestaña Documentos solo con módulo `docs` |
| `/activos/documentos` | Listado · `?documentId=` | Editor (Editor / Vista previa), historial de versiones, ver documento, rechazo con motivo | — | `documento-editor-dialog` (Markdown, límite de contenido) | Flujo Borrador → Aprobación → Vigente, «Publicar»/«Reactivar» |
| `/administracion/frameworks` | Controles · Validaciones (N) · bandeja de solicitudes | Validación (alta/edición) | — | Validación; aprobar/no aplica/bloquear gate | Gates GC1 a GC5, GC5 sin aprobación manual, proyecto cerrado |
| `/gobierno/auditoria` | Filtros (Objeto, Acción, Código) + tabla paginada | Ver cambio | — | Filtros | Alcance propio para el integrante, tarjetas móviles |
| `/gobierno/mis-permisos` | Rol y alcance · Qué puedes hacer (20 capacidades) · módulos permitidos | — | — | — | Texto distinto para el administrador |
| `/gobierno/equipo` | Usuarios y grants | Crear usuario, crear grant, reenviar invitación, exigir/retirar cambio de contraseña, rol de administrador | — | Usuario, grant | Insignia «Cambio de contraseña pendiente», tarjetas móviles, jerarquía de roles asignables |
| `/administracion/maestras`, `/catalogs` | Catálogo seleccionable + ítems | Alta/edición de ítem | — | `catalog-form-dialog` (código con formato `A-Z0-9_`, máx. 40) | Solo lectura sin módulo `admin`, «Solo lectura.» |
| `/administracion/areas` | Listado | Área | — | Nombre, código, orden, estado | Bloqueo al desactivar con procesos activos |
| `/administracion/procesos` | Listado por área | Proceso | — | Código, área, estado | Aviso con recuento al desactivar |
| `/administracion/solicitantes` | Listado | Solicitante | — | Nombre, correo, área | Unicidad por nombre y área; «Sin correo» |
| `/administracion/documentos-cierre` | Por proceso: requisitos y exclusiones | Requisito (alta/edición, guía adjunta) | — | `requisito-form-dialog` | Solo el jefe define; los demás ven «Solo el jefe de área…» |
| `/administracion/configuracion-smtp` | SMTP · Administradores del sistema | Prueba de envío, confirmación al dar/quitar administrador | — | Host, puerto, remitente, contraseña write-only | Solo ADMIN |
| `/administracion/tokens-acceso` | Duración máxima · listado | Revocar con confirmación | — | Duración (30 a 365 días) | Filtro Activos/Vencidos/Revocados, paginación de 25 |
| `/administracion/ia` | Agentes · Catálogo de modelos · Consumo · Presupuesto | Modelo (`modelo-dialog`) | — | Prompt base, modelo, parámetros, credenciales Bedrock, presupuesto | Solo ADMIN, tarjetas móviles en consumo, `BudgetProgress` |

### 4.3 Detalles del shell y de las rutas especiales de Next

| Elemento | Archivo | Qué hace | Estado de revisión |
| --- | --- | --- | --- |
| Layout raíz | `app/layout.tsx` | Fuentes, `ThemeProvider`, `ActorProvider`, `TooltipProvider`, `RouteGuard`, `Toaster`; `lang="es"`; `themeColor #0F2557` | Auditada: indirecta (fuentes, tema y proveedores funcionan en las 598 mediciones) |
| Guard de rutas | `components/route-guard.tsx` | Modo `jwt`: estados de pantalla completa («Cargando tu sesión…», «Comprobando…», «Redirigiendo…»), rutas públicas sin shell, cambio de contraseña forzado, `next` seguro | No evaluable: solo se recorrió el modo `dev-header`; el modo `jwt` no se ejecutó |
| Shell | `components/app-shell.tsx` | Menú lateral (≥ 1024 px), barra superior con cajón móvil, `main#contenido`, skip link, proveedores de Asistente y Chat | Con hallazgos (H-007, H-010, H-011) |
| Error de ruta | `app/error.tsx` | «No fue posible mostrar esta pantalla» dentro del shell, con Reintentar | No evaluable: no se provocó un error de ejecución |
| Error global | `app/global-error.tsx` | Último recurso fuera del shell | No evaluable: no se provocó |
| 404 | `app/not-found.tsx` | «Esta dirección no existe o cambió», dentro del shell | No evaluable: no se visitó una ruta inexistente |
| Layout de chat | `app/chat/layout.tsx` | `viewport.interactiveWidget = resizes-content` | Auditada: carga correcta en `/chat` |
| Barra superior | `app-shell`, `header-app-switcher`, `workspace-crumbs`, `global-code-search`, `notification-bell`, `chat-trigger`, `assistant-trigger`, `theme-toggle`, `user-menu` | Selector de aplicaciones, migas, buscador/paleta `Ctrl/⌘+K`, campana, chat, asistente, tema, usuario | Con hallazgos (H-007, H-032) |
| Menú lateral | `app-sidebar.tsx`, `use-sidebar-mode`, `use-collapsed-nav-groups` | Expandido, riel de iconos (automático entre 1024 y 1279 px), grupos plegables, sección «Workspace» plegada | Con hallazgos (H-010): colapso a riel entre 1024 y 1279 px no medido |
| Menú móvil | `mobile-nav.tsx` (`Sheet`) | Cajón con marca y selector de aplicaciones | Auditada: a 375 px el menú se colapsa; el cajón no se abrió en la prueba |

## 5. Menú y módulos fuera del menú

### 5.1 Estructura del menú (`NAV_GROUPS`: 8 grupos, 29 ítems)

| Grupo | App | Ítems |
| --- | --- | --- |
| (entrada, sin título) | Demanda | Panel del área, Mi trabajo, Actividades recurrentes |
| Demanda | Demanda | Solicitudes, Triage, Priorización, Aprobaciones |
| Ejecución | Demanda | Planificación, Capacidad, Portafolio, Indicadores |
| Seguimiento | Demanda | Bitácora, Reporte semanal, Reuniones y compromisos |
| Activos y conocimiento | Demanda | Activos, Documentos |
| Chat | Chat | Conversaciones |
| Gobierno | transversal | Controles, Auditoría, Mis permisos |
| Administración | transversal | Equipo y permisos, Maestras, Áreas, Procesos, Solicitantes, Documentos de cierre, Configuración SMTP, Tokens de acceso, Agentes de IA |

Dos aplicaciones reales (`NAV_APPS`: Demanda y Chat) y una anunciada (`NAV_UPCOMING_APPS`: Service Desk, «Próximamente», no navegable).

### 5.2 Fuera del menú

No aparecen como ítem y se alcanzan por otro camino:

| Ruta | Cómo se llega |
| --- | --- |
| `/aplicaciones` | Logo (con varias apps), selector de aplicaciones |
| `/asistente`, `/asistente/nueva`, `/asistente/[id]` | Botón y panel del asistente en la barra superior |
| `/perfil` | Menú de usuario |
| `/login`, `/olvide-contrasena`, `/restablecer-contrasena`, `/activar-cuenta` | Enlaces de correo y redirección del guard |
| `/cambiar-contrasena` | Redirección del guard con `mustChangePassword` |
| `/demanda/solicitudes/[id]` | «Ver detalle» en Solicitudes, enlaces de código (`IdChip`) y buscador |
| `/seguimiento/portafolio/[id]` | Fila del Portafolio |
| `/activos/catalogo/[id]` | Nombre del activo en el catálogo |
| `/seguimiento/tareas` | Título de tarea en Mi trabajo, Planificación y notificaciones |
| `/catalogs` | Ruta original de Maestras, marca «Maestras» como activa |
| `/seguimiento/proyectos` | Ruta conservada sin ítem (la sección no existe aún) |
| `/seguimiento/compromisos`, `/seguimiento/novedades`, `/activos/catalogo/[id]/historial` | Marcadores antiguos (redirigen) |
| `/` | Raíz |

El módulo **Chat** vive en dos lugares: la app `/chat` (pantalla completa) y el icono con contador del encabezado de todas las pantallas (`ChatProvider`, `ChatTrigger`). El **Asistente** vive en el panel del shell y en `/asistente*`.

## 6. Modales, paneles laterales y formularios

Cifras de `analisis-estatico.mjs`: 50 archivos importan `ui/dialog`; 7 importan `ui/sheet`; 45 archivos se llaman `*dialog*`/`*form-dialog*`; 15 se llaman `*panel*`/`*sheet*`/`*drawer*`; 62 usan `ConfirmDialog` o `ReasonDialog`.

### 6.1 Diálogos por módulo

| Módulo | Diálogos |
| --- | --- |
| Compartidos | `confirm-dialog`, `reason-dialog` (motivo obligatorio), `requirements-panel` (requisitos previos a enviar), `note-versions-dialog` (versiones de nota), buscador `global-code-search` (paleta) |
| Actividades recurrentes | `definition-form-dialog` (756 líneas), `complete-occurrence-dialog` (546), `occurrence-detail-dialog` |
| Capacidad | `asignacion-form-dialog`, `disponibilidad-form-dialog`, `excepcion-form-dialog`, `horario-form-dialog` (455) |
| Activos | `activo-form-dialog` |
| Documentos | `documento-editor-dialog`, `historial-dialog`, `ver-documento-dialog` |
| Solicitudes | `solicitud-form-dialog` (616), `closure-upload-dialog`; diálogos anidados de solicitante y área |
| Planificación | `phase-dialog`, `task-dialog` (546), `participants-dialog`, `block-reason-dialog`, `submit-review-dialog` (323) |
| Seguimiento | `diario-form-dialog`, `actividad-form-dialog` (884), `semanal-form-dialog`, `reunion-form-dialog` (877), `compromiso-form-dialog` (503), `bloquear-compromiso-dialog`, `enviar-acta-dialog`, `registrar-duracion-dialog` |
| Aprobaciones | `devolver-dialog` |
| Gobierno | `ver-cambio-dialog`, `create-user-dialog`, `create-grant-dialog`, `validation-form-dialog` |
| Administración | `area-form-dialog`, `proceso-form-dialog`, `requester-form-dialog`, `requisito-form-dialog`, `catalog-form-dialog`, `modelo-dialog` |
| Chat | `new-conversation-dialog`, `add-members-dialog`, `rename-dialog`, `explore-channels-dialog` |
| Asistente | `attachment-text-dialog` |

### 6.2 Paneles laterales y cajones (`Sheet`)

| Dónde | Contenido |
| --- | --- |
| `mi-trabajo-view` | Detalle de tarea sin salir de la lista (`?taskId=`) |
| `plan-view` | Detalle de tarea en Planificación |
| `bitacora-detalle` | Detalle del diario |
| `detalle-semana-sheet` | Detalle de una celda de la matriz de capacidad |
| `assistant-panel` | Asistente del portal (panel del shell) |
| `chat-thread` | Hilo del chat en móvil |
| `mobile-nav` | Menú móvil |

Paneles en línea (no `Sheet`): `plan-guide-panel`, `asset-base-panel` (Triage), `sugerencias-panel` (Bitácora), `acta-ia-panel`, `actas-panel`, `compromisos-panel`, `compromisos-mis-reuniones-panel`, `compliance-panel`, `closure-panel`, `details-panel` (Chat), `bitacora-panel`, `requirements-panel`.

### 6.3 Formularios

45 diálogos de formulario más 6 formularios de página (`login-form`, `forgot-password-form`, `set-password-form`, `change-password-form`, `presupuesto-ia-form`, configuración SMTP). Controles comunes: `Field`/`FormSections` (`components/field.tsx`, `form-sections.tsx`), `SearchableSelect`, `MultiSelectFilter`, `PeriodFieldset`, `RichText`, `HoursInput`, `ParticipantesField`, `SolicitudField`, `DuracionField`. Reglas de formulario del diseño: dos columnas desde `lg`, navegación interna en formularios largos y barra de acciones fija (`design-system-desktop.md` §7); su aplicación real se mide en la fase 7 del encargo.

## 7. Estados especiales transversales

| Estado | Componente o mecanismo | Uso medido |
| --- | --- | --- |
| Cargando | `Skeleton`, `TableSkeleton`, `PageFallback` (con `h1` ya pintado), `aria-busy` | 75 archivos |
| Vacío | `EmptyState` (alto máximo 160 px en tablas) | 46 archivos |
| Error | `ErrorState` con «Reintentar»; `InlineNotice` | 45 archivos |
| Sin acceso | `ModuleGate`, `NoAccessNotice`, `RouteGuard` | ver `permisos-por-pantalla.mjs` |
| Deshabilitado con motivo | `DisabledReason`, `BlockedReason` | |
| Confirmación y deshacer | `ConfirmDialog`, `ReasonDialog`, `use-undoable-action` (toast con Deshacer) | 62 archivos |
| Sesión expirada | `ActorProvider` (401) → `/login?expired=1` | |
| Cambio de contraseña forzado | `RouteGuard` + `password-gate` | |
| 404 y error de ejecución | `not-found.tsx`, `error.tsx`, `global-error.tsx` | |
| Solo lectura / proyecto cerrado | Insignias y acciones deshabilitadas con motivo | |
| Móvil | `DataCardList` en lugar de tabla bajo 768 px | 24 archivos |

## 8. Componentes compartidos

### 8.1 `components/` (raíz, 60 archivos) y subcarpetas

| Familia | Componentes |
| --- | --- |
| Estructura de página | `PageLayout` (`fluid` 1760 px, `form` 960, `reading` 720), `PageHeader`, `PageFallback`, `Section`, `MasterDetail`, `RequestContextBar`, `WorkspaceCrumbs` |
| Shell y navegación | `AppShell`, `AppSidebar`, `MobileNav`, `AppSwitcher`, `HeaderAppSwitcher`, `SkipLink`, `UserMenu`, `ThemeToggle`, `ThemeProvider`, `Brand` (`BrandMark`, `BrandName`), `GlobalCodeSearch`, `NotificationBell` |
| Datos | `DataTable`, `DataView`, `DataCardList`, `ServerList`, `ListPager`, `ListSearchBar`, `Toolbar` (`FilterField`, `SearchInput`), `MultiSelectFilter`, `SearchableSelect`, `RowActions`, `TableSkeleton`, `DescriptionList`, `ReferenceCell` |
| Indicadores | `StatTile`, `StatusBadge` (y `PriorityBadge`), `DueBadge`, `IdChip`, `TaskProgress`, `UtilizationBar`, `BlockedReason`, `DisabledReason` |
| Estados | `EmptyState`, `ErrorState`, `InlineNotice`, `NoAccessNotice`, `ModuleGate`, `RouteGuard` |
| Formularios | `Field`, `FormSections`, `PeriodFieldset`, `ConfirmDialog`, `ReasonDialog`, `SetPasswordForm`, `RichText`, `RequirementsPanel` |
| Contenido | `MarkdownView`, `MarkdownViewContent` |
| Dominio compartido | `RequestInbox`, `RequestWorkbench` (bandejas de Triage, Priorización, Planificación, Controles), `RequesterEmailNotice`, `VerAuditoriaLink` |
| `ui/` (20, base shadcn/Radix) | `badge`, `button`, `card`, `checkbox`, `dialog`, `dropdown-menu`, `input`, `label`, `radio-cards`, `segmented-radio`, `select`, `separator`, `sheet`, `skeleton`, `sonner`, `switch`, `table`, `tabs`, `textarea`, `tooltip` |
| `assistant/` (19) | Panel, provider, conversación, compositor, adjuntos, tarjeta de propuesta, insignia de simulación |
| `chat/` (22) | Provider, lista, hilo, compositor, editor, menciones, panel de detalle, 4 diálogos |
| `bitacora/` (17) | Compositor, feed, filtros, notas, restricciones, versiones (bitácora del proyecto y de la tarea) |

### 8.2 Adopción de los componentes de estructura (conteo de archivos que los importan)

| Componente | Archivos |
| --- | ---: |
| `PageHeader` | 43 |
| `PageLayout` | 42 |
| `EmptyState` | 46 |
| `ErrorState` | 45 |
| `DataTable` | 22 |
| `DataCardList` | 24 |
| `ListSearchBar` | 2 |
| `ui/table` directo sin `DataTable` | 21 (19 vistas reales; los otros 2 son `data-table.tsx` y `row-actions.tsx`) |

## 9. Dependencias entre módulos

### 9.1 Flujo funcional (ciclo de vida de una solicitud)

```text
Solicitudes → Triage → Priorización → Aprobaciones → (Comprometida)
   → Planificación (plan, fases, tareas, compromiso) → Aprobaciones (autorizar plan)
   → Ejecución: Mi trabajo / Detalle de tarea / Bitácora del proyecto
   → Portafolio e Indicadores (lectura) → Controles (GC1–GC5)
   → Cierre del proyecto (ficha de la solicitud) → Aprobaciones (aprobar cierre)
```

Estados de solicitud mencionados en la documentación: Registrada, Devuelta, Rechazada, en triage, Priorizada, Comprometida, en ejecución, Cerrada (15 opciones agrupadas por fase del flujo en el filtro de Estado).

### 9.2 Relaciones entre pantallas

| Origen | Destino | Relación |
| --- | --- | --- |
| Triage | Activos | Asocia un activo existente («activo base»); no crea activos |
| Activos | Documentos | La ficha del activo tiene la pestaña Documentos; Documentos pertenecen a activos |
| Activos | Solicitudes | Pestaña Solicitudes de la ficha (historial) |
| Solicitudes, Triage, Priorización | Solicitantes (Administración) | «Agregar correo» y alta anidada de solicitante y área |
| Planificación | Capacidad | Las horas planificadas de planes autorizados alimentan la demanda de capacidad |
| Planificación, Mi trabajo, Detalle de tarea | Detalle de tarea | Mismo componente `task-detail` (página y panel lateral) |
| Mi trabajo | Aprobaciones y Recurrentes y Documentos de cierre | Colas plegables que reutilizan las mismas APIs |
| Documentos de cierre (Administración) | Ficha de la solicitud, Mi trabajo | Los requisitos definidos se cargan en el bloque «Documentos de cierre» |
| Reuniones | Bitácora, Actividades recurrentes | Integración documentada «Bitácora ↔ Reuniones ↔ Compromisos ↔ Recurrentes» |
| Panel del área | Todas las bandejas | «Requiere tu atención» enlaza a Triage, Priorización, Aprobaciones y Mi trabajo |
| Portafolio | Ficha de la solicitud | `/seguimiento/portafolio/[id]` reutiliza `FichaView` con `from="portafolio"` |
| Maestras | Todas las listas | Catálogos y parámetros (tipos, criticidad, descripciones de ayuda) |
| Equipo y permisos | Todo | Roles y grants determinan módulos y alcance |
| Agentes de IA | Triage, Reuniones (acta), Bitácora (sugerencias), Asistente | Configuración de modelos, prompts y presupuesto |
| Chat y Asistente | Toda la app | Presentes en el shell |
| Notificaciones y buscador | Toda la app | Campana y `Ctrl/⌘+K` enlazan a pantallas, solicitudes y tareas |

### 9.3 Dependencias técnicas del frontend

- `lib/navigation.ts` es un módulo puro cargado también por `e2e/web-lib.spec.ts`; no debe importar React ni Next.
- Los módulos de `lib/` hablan con la API y exponen tipos del contrato; las vistas no llaman a `fetch`.
- `FichaView` (`demanda/solicitudes/[id]`) es consumida por dos rutas; `CatalogsView` por dos; `AssistantPage` por tres.
- Módulos de backend consumidos (carpetas de `apps/api/src/modules`): `ai`, `area`, `assistant`, `audit`, `auth`, `capacity`, `catalog`, `chat`, `closure`, `coordination`, `governance`, `grant`, `help`, `knowledge`, `mail`, `notification`, `plan`, `portfolio`, `process`, `project-note`, `recurring-activity`, `request`, `requester`, `search`, `storage`, `system-settings`, `user`.

## 10. Sistema de diseño existente y deuda pendiente

Lo que sigue resume lo que ya se hizo para no repetirlo. Se verificó contra el código (cifras de §10.3) y contra la documentación; donde no se pudo verificar se dice.

### 10.1 Documentos del sistema de diseño

| Documento | Qué fija |
| --- | --- |
| `.kiro/steering/25-marca-gibo.md` | Concepto «Lienzo Claro»/«Dark Tech»; tokens (`--background`, `--card`, `--primary` `#176BEB`, enlace `#145CCB`, cian solo decorativo, `--radius` 0.75 rem); Inter 400/500/600 y Montserrat 700; `font-mono` solo para códigos; reglas de color (solo tokens semánticos, `text-link` y no `text-primary`); `shadow-card`, `rounded-xl`; badges siempre con etiqueta e icono; contraste WCAG 2.2 AA medido en ambos temas |
| `docs/design/design-system-desktop.md` | Diseño «desktop first»: escala tipográfica, espaciado (base 4 px), tres anchos de página, tres densidades de tabla (32/40/52) con cabecera fija y paginación de 25, `FilterBar`, `StatTile` de 64 px, maestro-detalle (lista 320 px), formularios en dos columnas, cinco tamaños de diálogo, vacíos de máx. 160 px; PR A a E implementados |
| `docs/design/identidad-color-menu.md` | Menú marino en ambos temas, lienzo tintado `#EBF0F7`, filete degradado de marca, variante `sidebar` de `Button`, contrastes medidos |
| `docs/design/ux-cromo-discreto.md` | Selector de aplicaciones como botón-icono en la barra superior, buscador compacto (`Ctrl/⌘+K`), más altura para la navegación |
| `docs/design/auditoria-ux-2026-10.md` | Auditoría de 31 rutas: 17 hallazgos corregidos (PR #25 a #29), 5 pendientes en backlog |
| `docs/plan-mejora/README.md` | Auditoría de 32 módulos (2026-11-15): 4 Rojo, 21 Amarillo, 7 Verde; 176 opciones (21 P1, 86 P2, 69 P3) en 5 oleadas |
| Specs `docs/design/*-ui.md` y `oleada-*.md` | Capacidad semanal, bitácora del proyecto, chat, asistente, cierre con el solicitante, listados, móvil y accesibilidad, códigos visibles, filtros múltiples, tarjetas móviles, aprobar en lote, portafolio |
| `docs/design/workspace-apps-gibo.md` | Workspace con aplicaciones, selector y launcher |

### 10.2 Qué ya está hecho (según la documentación y verificado en el código cuando se indica)

| Área | Hecho | Verificación |
| --- | --- | --- |
| Identidad | Tokens OKLCH en `globals.css`, tema claro/oscuro, menú marino, filete degradado, `shadow-card` | `globals.css` tiene 171 variables; `shadow-card` en 94 usos |
| Color | Prohibición de paleta Tailwind cruda | **0** clases de paleta (`bg-blue-600`…) en 341 `.tsx` (script) |
| Texto azul | `text-link` en lugar de `text-primary` | **0** usos de `text-primary` como texto (script) |
| Estructura de página | `PageLayout` con tres anchos; `PageHeader` en una fila | 42 y 43 archivos lo usan |
| Tablas | `DataTable` con densidades, cabecera fija, paginación servidor de 25 (oleada 3, PR-B) | 22 vistas usan `DataTable`; 19 usan `ui/table` directamente (ver deuda) |
| Móvil | `DataCardList` bajo 768 px, objetivos táctiles de 44 px, filtros plegables | 24 archivos |
| Filtros | Selección múltiple con O dentro y Y entre filtros | `multi-select-filter` |
| Estados | `EmptyState` ≤ 160 px, `ErrorState` que distingue 403 de red, `PageFallback` con `h1` | 46 y 45 archivos |
| Códigos | `IdChip` (PRY-, `-F`, `-T`, ACT-, DOC-) con búsqueda global `Ctrl/⌘+K` | |
| Menú | Sin proyectos «Próximamente», grupos plegables, pie en una fila, selector de apps en la barra superior | |
| Accesibilidad | Skip link, `main#contenido`, foco visible, `aria-live`, `motion-reduce` | 140 `role="status"`/`aria-live`, 50 `motion-reduce:` |
| Panel | «Requiere tu atención», distribuciones sin ceros, sin selector de periodo | |
| Plan de mejora | Oleadas 1 a 5 descritas en `frontend-pantallas.md` | Ver advertencia sobre `BACKLOG.md` más abajo |

### 10.3 Deuda pendiente detectada

Se separan cuatro orígenes: lo que los propios documentos dejan abierto, lo que la verificación estática muestra, lo que contradice el encargo y lo que solo puede decidirse viendo la aplicación.

**A. Pendiente declarado en la documentación**

| Pendiente | Origen | Estado verificado |
| --- | --- | --- |
| Acciones de fila consistentes (una acción principal con etiqueta y el resto en «…») | M9, BL-029 | `pendiente` en `BACKLOG.md`; `RowActions` existe, su adopción se mide en fase 6 |
| Menú: validar la agrupación con el equipo antes de reagrupar | BL-027/BL-030 | `pendiente`. El menú tiene 8 grupos y 29 ítems; la documentación dice 7 y 27 (ver §11) |
| Datos maestros sin tilde (viven en la BD) | A5, BL-026 | No verificable desde el código; requiere datos |
| Auditoría y Maestras legibles (frases, nombres en lugar de códigos) | M10/M11, BL-028 | `pendiente` |
| Dividir las vistas más grandes (`plan-view`, `triage-view`…) | BL-014 | `pendiente`; siguen 5 archivos > 1000 líneas (§ resultados estáticos) |
| Filtros de selección múltiple en el resto de los listados | BL-038 | `pendiente` |
| Patrón de listado paginado en Plan, Capacidad, Reporte semanal, Actas y Controles | BL-081 | `pendiente` |
| Portafolio «Entrega»: vista móvil y contraste | BL-053 | `pendiente` |
| Alta de solicitud como página (`PageLayout width="form"`) | `design-system-desktop.md` §16 | Propuesta no implementada; el alta sigue siendo un diálogo |
| Descubribilidad del selector de apps cuando llegue la segunda app; código muerto `openSearchPalette` | `ux-cromo-discreto.md` §11 | `knip` no reporta `openSearchPalette`; sí reporta `DESKTOP_QUERY` en `global-code-search.tsx` como export sin uso |
| Opción C (barra superior marino) y confirmación del lienzo `#EBF0F7` | `identidad-color-menu.md` §8 | El lienzo `#EBF0F7` está adoptado en `25-marca-gibo.md`; la opción C no figura como decisión |
| Service Desk (aplicación anunciada) | `NAV_UPCOMING_APPS` | Placeholder sin ruta |

**B. Pendiente que muestra la verificación estática** (detalle en `resultados-estaticos.md`)

- 247 valores arbitrarios de Tailwind (124 distintos), de ellos 75 `max-w-[...]` sin escala y 9 `text-[10px|11px]` fuera de la escala tipográfica.
- Siete alturas de control en uso (`h-6` a `h-12`) y cinco radios (`sm`, `md`, `lg`, `xl`, `full`) sin regla única por componente; sombras fuera del token (`shadow-md`, `shadow-sm`, `shadow`, `shadow-lg`: 17 usos frente a 94 de `shadow-card`).
- 19 vistas con la tabla base `ui/table` en lugar de `DataTable`.
- 3 pares de componentes duplicados entre Asistente y Chat (`ChatThread`, `Composer`, `ConversationList`) y 9 nombres de componente repetidos dentro de archivos distintos.
- 27 archivos entre 600 y 1000 líneas y 5 por encima de 1000; 17 archivos con más de 15 `useState` (máximo 33, `plan-view`).
- Sin caché de peticiones: `listProcesses` se invoca desde 14 carpetas.
- 1 archivo sin uso (`ui/separator.tsx`) y 1 dependencia sin uso (`@radix-ui/react-separator`); 99 exports y 99 tipos exportados sin uso según `knip`.

**C. Frente al encargo, no hay hoy**

- Sin Storybook, sin Stylelint, sin regresión visual, sin librería de gráficos (los indicadores son tarjetas y barras propias), sin vista de cronograma/Gantt (la documentación la pospone: plan 3.1, D20).
- La regla de «un solo patrón de acciones de fila» y el criterio de confirmación de acciones no reversibles aún no son verificables sin la auditoría visual.

**D. Solo medible en ejecución (fase 2)**: jerarquía visual, espacios vacíos, tamaños reales por resolución (1280×720 a 2560×1440 y zoom), contraste real, errores de consola, desbordamientos, foco, orden de tabulación, tiempos de carga.

### 10.4 Advertencia sobre el estado del backlog

`docs/BACKLOG.md` mantiene en estado `pendiente` las filas BL-055 a BL-080 (derivadas del plan de mejora), mientras que `frontend-pantallas.md` describe como implementados muchos de sus puntos (p. ej. Panel sin selector de periodo, «Devuelta» con reenvío, aprobar en lote). No se sabe cuáles de esas filas quedan realmente abiertas sin cotejar cada una con el código. Antes de proponer trabajo sobre un hallazgo del plan de mejora, la matriz de hallazgos de la fase 2 debe verificarlo en la aplicación, no citar el backlog.

## 11. Inconsistencias detectadas hasta ahora

Provisional: son hallazgos de lectura de código y de análisis estático. La matriz de hallazgos definitiva sale de la auditoría visual.

| # | Tipo | Hallazgo | Evidencia |
| --- | --- | --- | --- |
| I-01 | Documentación | `navigation.ts` y `frontend-pantallas.md` dicen «7 grupos y 27 ítems» (el comentario de `navigation.ts` dice 8 grupos y 27 ítems); el arreglo `NAV_GROUPS` tiene 8 grupos y **29 ítems** | `navigation.ts` |
| I-02 | Arquitectura | Dos `page.tsx` montan la misma vista (`/administracion/maestras` y `/catalogs`; `/demanda/solicitudes/[id]` y `/seguimiento/portafolio/[id]`): dos URL para una pantalla. **Ruta canónica (ola 6d, D-04):** Maestras = `/administracion/maestras` (`/catalogs` se conserva, operativa y fuera del menú); ficha = `/demanda/solicitudes/[id]` (`/seguimiento/portafolio/[id]` se conserva: la genera el Portafolio y quien solo tiene `portfolio`); `/seguimiento/proyectos` se conserva sin ítem de menú. Ninguna ruta se elimina ni se redirige. Detalle en `docs/aplicacion/frontend-pantallas.md` («Rutas duplicadas») | árbol de archivos |
| I-03 | Arquitectura | Componentes con el mismo nombre y propósito parecido en `assistant/` y `chat/` (`ChatThread`, `Composer`, `ConversationList`) | `analisis-estatico.mjs` |
| I-04 | Arquitectura | Componentes locales repetidos entre vistas: `CodeCell` (2), `ProgressBar` (2), `ProgressCell` (2), `GroupHeading` (3), `RequirementRow` (2), `DueBadge` (local y compartido), `Avatar` (local y en `user-menu`), `Field` (local y compartido) | `analisis-estatico.mjs` |
| I-05 | Visual | Dos formas de pintar una tabla: `DataTable` (22) y `ui/table` directo (19 vistas) | `analisis-estatico.mjs` |
| I-06 | Visual | Alturas de control mezcladas (`h-6`…`h-12`, siete valores), con `h-11` (44 px) como mayoría (206 usos) y `h-8` (59), `h-9` (38), `h-10` (38) | `analisis-estatico.mjs` |
| I-07 | Visual | Radios mezclados (`rounded-lg` 176, `rounded-xl` 146, `rounded-md` 111) frente a la regla «`rounded-xl` en tarjetas y tablas» | `analisis-estatico.mjs`, steering 25 |
| I-08 | Visual | Textos de 10 y 11 px fuera de la escala (`text-[11px]` ×8, `text-[10px]` ×1) | `analisis-estatico.mjs` |
| I-09 | Visual | Sombras fuera del token: 17 usos de `shadow`, `shadow-sm`, `shadow-md`, `shadow-lg` | `analisis-estatico.mjs` |
| I-10 | Visual | Colores directos en lugar de tokens: `bg-black/40` (overlays de `ui/dialog` y `ui/sheet`) y un `before:bg-white` (barra del ítem activo de `app-sidebar.tsx`); el HEX `#0F2557` en `layout.tsx` (`themeColor`, exigido por Next). Son 4 usos en total; no hay clases de paleta | `analisis-estatico.mjs` |
| I-11 | Rendimiento | Peticiones repetidas sin caché ni compartición (lista de procesos, catálogos, solicitudes, personas de coordinación) | `analisis-estatico.mjs` |
| I-12 | Mantenibilidad | Vistas de más de 1000 líneas con más de 20 `useState` (`plan-view` 1807/33, `documentos-view` 1015/27) | `analisis-estatico.mjs` |
| I-13 | Accesibilidad | Un `div` con `onClick` (`global-code-search.tsx`) y 19 `outline-none` sin `ring`/`focus-visible` cercano (heurística, por verificar) | `analisis-estatico.mjs` |
| I-14 | Código muerto | `ui/separator.tsx` y `@radix-ui/react-separator` sin uso; exports sin uso (`knip`) | `knip` |
| I-15 | Navegación | `/seguimiento/proyectos` mantiene una pantalla placeholder sin ítem de menú | árbol de archivos |
| I-16 | Navegación | `Reporte semanal` y `Bitácora` comparten `moduleKey: 'log'`; `Configuración SMTP` y `Tokens de acceso` comparten `systemSettings` | `navigation.ts` |
| I-17 | Documentación | El backlog conserva como `pendiente` filas que la documentación describe como hechas (ver §10.4) | `BACKLOG.md` y `frontend-pantallas.md` |

## 12. Cobertura y verificación del inventario

- Cobertura de rutas: el script lista cada `page.tsx` y las 49 filas de §4.1 corresponden una a una con su salida (se comprobó el número y el cruce con el menú y con `frontend-pantallas.md`).
- Cobertura de menú: los 29 ítems del menú tienen su ruta en §4.1 (ningún ítem sin `page.tsx`).
- Cobertura de componentes: los 60 archivos de `components/`, los 20 de `ui/` y las subcarpetas `assistant/`, `chat/`, `bitacora/` están listados por familia en §8.
- Lo que este inventario no cubre todavía: el comportamiento en ejecución, los datos reales y los roles probados con usuarios de prueba. Eso lo cubre la fase 2 (ver [03](03-diagnostico-inicial.md)): la columna «Estado de revisión» tiene valor para las 49 rutas.
