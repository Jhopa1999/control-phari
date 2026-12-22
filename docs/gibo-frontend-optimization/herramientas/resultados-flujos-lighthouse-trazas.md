# Resultados: flujos por rol, Lighthouse y trazas de Performance

Fecha de ejecución: 2026-12-22. Entorno aislado (API 3101 con `AUTH_MODE=dev-header`, datos de `datos-prueba/MANIFIESTO.md`). Todo lo de este documento sale de las corridas descritas; lo que no se pudo evaluar está en cada sección y en §5.

Scripts (reproducibles, en esta carpeta):

| Parte | Script | Qué hace |
| --- | --- | --- |
| 1. Flujos | [`flujos-por-rol.mjs`](flujos-por-rol.mjs) | Recorre el ciclo completo con la interfaz y el actor de cada rol; luego comprueba visibilidad y permisos |
| 2. Lighthouse | [`lighthouse-produccion.mjs`](lighthouse-produccion.mjs) | Lighthouse 13.9.1 (Apache-2.0) sobre una compilación de producción |
| 3. Trazas | [`trazas-rendimiento.mjs`](trazas-rendimiento.mjs) | Trazas de Chrome (CDP vía Playwright) de tablas y gráficos |
| Evidencias | [`curar-evidencias-antes.mjs`](curar-evidencias-antes.mjs) | Genera `evidencias/antes/` (WebP) e `INDICE.md` |

Evidencia completa (fuera del repositorio): `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/`: `flujos/` (flujos.json y capturas por paso), `lighthouse/` (24 informes JSON y 8 pantallas finales), `trazas/` (8 trazas de Chrome y resumen.json). Selección curada de 108 capturas, con su ID de evidencia, en [`../evidencias/antes/INDICE.md`](../evidencias/antes/INDICE.md).

Las tres partes se ejecutaron en este orden y una a la vez: flujos (web de desarrollo), compilación de producción, Lighthouse, trazas.

## 1. Flujos completos por rol

Corrida final: solicitud `PRY-0024` («AUDITORIA flujo 1797930887198»), 23 pasos, datos creados solo a través de la interfaz o de la API real. Las corridas anteriores (tres) sirvieron para afinar selectores; en ellas fallaron pasos que luego pasaron con la selección corregida. Los resultados de una corrida previa están en `flujos-corrida3-previa/` (no se usan aquí).

Cada paso intenta la interfaz. «UI» = lo hizo la pantalla y la API confirmó el estado; «UI→API» = la pantalla falló o no se automatizó y el paso se completó por la API para poder seguir (el error queda en `flujos.json`).

| # | Rol | Paso | Modo | Resultado | Evidencia |
| ---: | --- | --- | --- | --- | --- |
| 1 | Integrante | Registrar solicitud (`Nueva solicitud`) | UI | OK: estado REGISTRADA | EV-FLU-01-registrar-solicitud |
| 2 | Líder | Triage (Continuar, proceso y activo) | UI | OK: EN_TRIAGE | EV-FLU-02-triage |
| 3 | Líder | Priorización, ocho criterios | UI | OK: BACKLOG_PRIORIZADO | EV-FLU-03-priorizacion |
| 4 | Líder | Abre Aprobaciones: no se le ofrece «Aprobar» | UI | OK: fila visible, 0 botones «Aprobar» | EV-FLU-04-revision-lider-sin-aprobar |
| 5 | Jefe | Aprobar con confirmación | UI | OK: COMPROMETIDA | EV-FLU-05-aprobacion |
| 6 | Líder | Crear plan, fase y tarea (responsable, fechas, 8 h) | UI | OK: tarea `PRY-0024-T01` | EV-FLU-06-plan-fase-tarea |
| 7 | Líder | Fijar compromiso y enviar a autorización | UI | OK: plan EN_AUTORIZACION | EV-FLU-07-plan-enviar |
| 8 | Jefe | Autorizar el plan | UI | OK: plan AUTORIZADO | EV-FLU-08-plan-autorizar |
| 9 | Integrante | Empezar la tarea (Mi trabajo) | UI | OK: EN_CURSO | EV-FLU-09-tarea-empezar |
| 10 | Integrante | Bloquear con motivo | UI | OK: BLOQUEADA | EV-FLU-10-tarea-bloquear |
| 11 | Jefe | Ve el bloqueo en el proyecto | UI | OK, comprobación débil (ver abajo) | EV-FLU-11-bloqueo-visible-jefe |
| 12 | Integrante | Desbloquear (volver a En curso) | UI | OK: EN_CURSO | EV-FLU-12-tarea-desbloquear |
| 13 | Integrante | Enviar a revisión con avance y evidencia | UI | OK: EN_REVISION | EV-FLU-13-tarea-revision |
| 14 | Líder | Aceptar la tarea en «Por aprobar» | UI | OK: TERMINADA | EV-FLU-14-tarea-aceptar |
| 15 | Líder | Capacidad: carga la matriz semanal | UI | OK, comprobación débil (ver abajo) | EV-FLU-15-capacidad |
| 16 | Líder, jefe | Controles GC4/GC5 hasta Operativa | **UI→API** | OK por API: OPERATIVA. La pantalla de controles solo se abrió | EV-FLU-16-gobierno-gc4-gc5 |
| 17 | Líder | Cargar los 6 documentos de cierre (enlaces) y enviarlos a aprobación | **UI→API** | OK por API. La pantalla no completó: `#closure-upload-url` no apareció en 30 s | EV-FLU-17-cierre-documentos |
| 18 | Jefe | Aprobar los 6 documentos de cierre | UI | OK: 6 aprobados desde Aprobaciones | EV-FLU-18-cierre-aprobar-documentos |
| 19 | Líder | Solicitar el cierre | UI | OK | EV-FLU-19-cierre-solicitar |
| 20 | Jefe | Aprobar el cierre | UI | OK: CERRADA | EV-FLU-20-cierre-aprobar |
| 21 | Líder | Enviar un mensaje de chat | UI | OK: el integrante lo recibe (API) | EV-FLU-21-chat-enviar |
| 22 | Integrante | Ve el mensaje en el chat | UI | OK | EV-FLU-22-chat-recibir |
| 23 | Integrante | Registrar un diario de bitácora | UI | OK: aparece en su listado | EV-FLU-23-bitacora-diario |

Resumen: 23 de 23 pasos con resultado OK; 21 por la interfaz y 2 completados por la API (16 y 17). La solicitud recorrió REGISTRADA → … → CERRADA con tres roles distintos. Evidencia: `flujos.json` (cada paso con modo, error, consola y captura).

Límites de estos pasos:
- Paso 11: se comprueba que la pantalla del proyecto contiene el texto «Bloquead…» o el motivo (2 coincidencias). No se verificó qué elemento lo muestra ni si es el bloqueo de esta tarea.
- Paso 15: se comprueba que el nombre del integrante aparece en la pantalla de Capacidad. Ese nombre ya estaba por los datos de prueba; no demuestra que las 8 h de la tarea nueva aumenten su carga. El valor de `capacity/weekly` queda en `flujos.json` sin interpretar.
- Paso 6: la consola registra un 404 `GET /requests/:id/plan` al abrir la planificación de una solicitud sin plan. Lo produce la propia pantalla antes de crear el plan; se anota, no se juzga.
- Paso 17: no se sabe si el diálogo de carga abrió y le faltaba el selector de modo (enlace o archivo) o no abrió. No se evaluó la carga de archivos (sin S3).

### Visibilidad y permisos

Fuente: `flujos.json` → `permisos`. Se abrieron 30 rutas con cada rol (120 cargas) y se comparó el módulo que el servidor concede (`/me/permissions`), el menú lateral y lo que muestra la ruta (texto «No tienes acceso» o redirección). Capturas de menú por rol: EV-PER-admin_menu, EV-PER-jefe_menu, EV-PER-lider_menu, EV-PER-integrante_menu.

| Rol | Módulos del servidor | Ítems del menú | Rutas que abren sin bloqueo | Discrepancias |
| --- | ---: | ---: | ---: | ---: |
| Administrador | 7 | 9 | 15 de 30 | 9 |
| Jefe de área | 27 | 27 | 27 de 30 | 0 |
| Líder de proceso | 22 | 22 | 23 de 30 | 1 |
| Integrante | 17 | 17 | 18 de 30 | 1 |

En jefe, líder e integrante el menú coincide con los módulos del servidor. Alcance de datos:

| Comprobación | Resultado |
| --- | --- |
| Solicitudes que ve cada rol | jefe 25, líder 25, integrante 21, administrador 0 (respuesta 200, lista vacía) |
| La solicitud del flujo | la ven jefe, líder e integrante (creador) |
| Persona sin acceso al proceso y que no la creó (`ana.torres@demo.local`) | la API responde 404 y la solicitud no está en su listado (8 solicitudes); la pantalla dice «No se encontró la solicitud». Evidencia: EV-PER-ajeno_detalle_solicitud |
| El líder en Aprobaciones | no ve «Aprobar» para la solicitud (EV-FLU-04) |

Acciones que la API debe rechazar (12 intentos con el rol equivocado):

| Rol | Acción | Respuesta | Esperada |
| --- | --- | ---: | --- |
| Integrante | Decidir un triage | 403 | 403 |
| Integrante | Evaluar la prioridad | 403 | 403 |
| Integrante | Crear un usuario | 403 | 403 |
| **Líder** | **Crear un usuario** | **201** | 403 |
| Integrante | Leer la auditoría (alcance propio) | 200 | 200 o 403 |
| Líder | Aprobar una solicitud | 403 | 403 |
| Integrante | Definir la plantilla de horario | 403 | 403 |
| Líder | Definir la plantilla de horario (solo jefe) | 403 | 403 |
| Administrador | Leer el portafolio | 403 | 403 |
| Integrante | Listar usuarios | 403 | 403 |
| Jefe | Leer los agentes de IA (solo administrador) | 404 | 403 o 404 |
| Integrante | Aprobar un cierre | 403 | 403 |

11 de 12 coinciden. El resto, hallazgos de esta parte:

1. **Un líder puede crear usuarios por la API (`POST /users` → 201).** La documentación y la matriz de capacidades reservan «Invitar y gestionar el equipo» al jefe de área (`team.manage`). Al leer `apps/api/src/modules/user/user.controller.ts` se ve que el decorador de clase permite a Administrador, Jefe y Líder, y `POST /users` no tiene uno propio; no se revisó el resto de la cadena de autorización. No se modificó nada (restricción del encargo: no tocar permisos). En el entorno aislado quedaron los usuarios `auditoria.l.<marca>@demo.local` de cada corrida (4). Es un hallazgo de permisos de severidad alta; hay que decidirlo antes de cerrar la fase de auditoría.
2. **El administrador abre 8 pantallas que su rol no tiene** (`/mi-trabajo`, `/demanda/solicitudes`, `/seguimiento/portafolio`, `/seguimiento/proyectos`, `/seguimiento/semanal`, `/administracion/frameworks`, `/gobierno/mis-permisos`, `/administracion/maestras`): no están en su menú, pero la ruta no se bloquea y cada una muestra su título. En `/mi-trabajo` el cuerpo dice «No fue posible cargar tu trabajo. No tienes el rol necesario para esta operación.» (EV-PER-admin__mi_trabajo): es el 403 de la API en bruto, no un estado de acceso denegado. Las otras 7 no se revisaron una a una más allá de que cargan el título (capturas `EV-PER-admin__*`).
3. **Maestras se abre en solo lectura para líder e integrante** (EV-PER-lider__administracion_maestras, EV-PER-integrante__administracion_maestras). La pantalla lo dice («Solo lectura. Administrar las maestras corresponde al jefe de área»). El servidor no les concede el módulo `admin`, así que la discrepancia es de la comparación, no necesariamente un defecto. Se deja la decisión de producto.
4. **El breadcrumb de la barra superior muestra un contexto equivocado**, ya señalado en el hallazgo 4 de la auditoría visual y ahora con más casos: «Workspace › Demanda» en `/mi-trabajo` del administrador (EV-PER-admin__mi_trabajo) y en Bitácora del integrante (EV-FLU-23), y «Workspace › Chat» en Maestras del integrante.
5. **Detector sin explicar:** para el administrador, `/administracion/ia` aparece como «sin acceso» en la comparación aunque el servidor le concede el módulo y la captura (EV-PER-admin__administracion_ia) muestra la pantalla cargada. El detector encontró el texto «No tienes acceso» dentro de `main`; no se localizó qué elemento lo contiene. No se declara ni error ni aprobación para esa ruta.

## 2. Lighthouse sobre compilación de producción

**Los números de desarrollo no son representativos; estos sí vienen de producción**: `next build` (Next.js 16.4.3, Turbopack) con `NEXT_PUBLIC_AUTH_MODE=dev-header` y `NEXT_PUBLIC_API_BASE_URL=http://localhost:3101`, servido con `next start -p 3100` apuntando a la API de prueba 3101. El build tardó 32 s y escribió solo en `apps/web/.next` (ignorada por git). Next reescribió `apps/web/next-env.d.ts` (archivo versionado, solo dos rutas de importación `.next/dev/types` → `.next/types`); se restauró con `git checkout` y `git status apps packages` quedó vacío al terminar. La web de desarrollo estaba en el mismo puerto 3100 (la API solo permite ese origen por CORS), por eso se detuvo durante el build y la medición y se volvió a levantar al final. No se usó el puerto 3000/3001.

Condiciones: Lighthouse 13.9.1, escritorio (1350×940), 3 corridas por pantalla (mediana), jefe de área, un Chromium de Playwright controlado por el puerto de depuración con `localStorage.actorId` (modo dev-header). Estrangulamiento simulado: 40 ms de latencia, 10 Mbit/s, CPU sin ralentizar. Datos: los del entorno aislado después de los flujos.

| Pantalla | Rend. | Accesib. | Buenas prácticas | SEO | FCP ms | LCP ms | TBT ms | CLS | Speed Index ms | Transferido KB | Peticiones | Rend. por corrida |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `/inicio` | 100 | 100 | 100 | 100 | 185 | 185 | 0 | 0,000 | 275 | 94 | 106 | 100/100/100 |
| `/demanda/solicitudes` | 100 | 100 | 100 | 100 | 183 | 434 | 0 | 0,037 | 296 | 124 | 113 | 100/100/100 |
| `/seguimiento/portafolio` | 100 | 100 | 100 | 100 | 183 | 403 | 0 | 0,034 | 289 | 131 | 129 | 100/100/100 |
| `/seguimiento/plan` | 96 | 100 | 100 | 100 | 173 | 592 | 0 | 0,117 | 324 | 102 | 127 | 96/96/96 |
| `/activos/capacidad` | **80** | 100 | 100 | 100 | 184 | 502 | 0 | **0,479** | 294 | 93 | 114 | 80/80/80 |
| `/mi-trabajo` | 97 | 100 | 100 | 100 | 172 | 353 | 0 | 0,101 | 225 | 100 | 117 | 94/97/97 |
| `/administracion/maestras` | 100 | 100 | 100 | 100 | 191 | 191 | 0 | 0,000 | 305 | 164 | 121 | 100/100/100 |
| `/gobierno/auditoria` | 100 | 100 | 100 | 100 | 183 | 438 | 4 | 0,023 | 341 | 108 | 123 | 100/100/100 |

Evidencia: `lighthouse/resumen.json`, `lighthouse/<pantalla>_corrida<n>.json` (informe completo) y `lighthouse/pantalla-final_<pantalla>.jpg` (lo que midió; EV-LH-*). Una primera ejecución midió pantallas sin sesión (el navegador de Lighthouse no tenía el actor) y se descartó (`lighthouse-descartada-sin-sesion/`); las pantallas finales de la corrida válida muestran los datos cargados.

Lectura, sin ir más allá de los números:
- Solo **Capacidad** pierde puntos de rendimiento: su CLS es 0,479 (Lighthouse considera «bueno» hasta 0,1). Plan (0,117) y Mi trabajo (0,101) quedan apenas por encima de ese umbral. No se identificó qué elemento se desplaza ni cuándo; el informe de Lighthouse lo detalla en la auditoría `layout-shifts` de cada JSON.
- Tiempos de carga bajos (FCP 172–191 ms, LCP 185–592 ms, TBT 0–4 ms) en una red local y sin ralentizar la CPU; en un equipo lento o con red real serán mayores. No hay medición de móvil ni de CPU 4× más lenta.
- La puntuación de accesibilidad de Lighthouse es 100 en las ocho, mientras que el axe de la auditoría visual encontró violaciones en estados con otros roles (bitácora, Mi trabajo del integrante). No se contradicen: Lighthouse evaluó una sola carga con jefe. Además, `label-content-name-mismatch` falla en Portafolio y Plan pero pesa 0 en la puntuación de Lighthouse.
- Una caída a 94 en una corrida de Mi trabajo, sin otra explicación en el informe.

## 3. Trazas de Performance de Chrome

Mismo servidor de producción (3100) y API 3101, jefe de área, 1440×900. Por pantalla: una carga de calentamiento sin grabar, y luego una traza con categorías de DevTools Performance (`devtools.timeline`, `v8.execute`, `blink.user_timing`, `loading`, `latencyInfo`) que cubre la carga, 8 desplazamientos del contenedor con más recorrido y, si existe, el clic en el primer encabezado de columna ordenable (en Capacidad, además, «semana siguiente»). Las trazas se abren en DevTools › Performance o en https://ui.perfetto.dev. Cifras del hilo principal del renderizador (`CrRendererMain`) y de `Performance.getMetrics`.

| Pantalla (qué es) | Tareas | Tareas > 50 ms | Tarea máxima ms | Scripting ms | Estilos y diseño ms | Pintura ms | Diseños (CDP) | Nodos DOM | Heap JS MB | Traza |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `/demanda/solicitudes` (tabla, 25 filas) | 1139 | 0 | 34 | 202 | 50 | 45 | 8 | 2857 | 22 | `traza_solicitudes.json` |
| `/administracion/maestras` (tabla, 25 de 205) | 1179 | 0 | 27 | 146 | 40 | 26 | 4 | 3120 | 17 | `traza_maestras.json` |
| `/activos/capacidad` (matriz semanal) | 1127 | 0 | 27 | 200 | 57 | 45 | 11 | **8659** | 22 | `traza_capacidad.json` |
| `/seguimiento/portafolio` (tarjetas y tablas) | 1411 | 0 | 21 | 173 | 63 | 58 | 11 | 2901 | 10 | `traza_portafolio.json` |
| `/demanda/resumen` (indicadores con barras propias) | 767 | 0 | 24 | 98 | 24 | 8 | 3 | 2089 | 15 | `traza_resumen.json` |
| `/inicio` (distribuciones por estado y prioridad) | 806 | 0 | 15 | 101 | 26 | 13 | 8 | 2295 | 15 | `traza_inicio.json` |
| `/seguimiento/plan` (tabla de tareas) | 1203 | 0 | 20 | 161 | 34 | 28 | 8 | 1845 | 14 | `traza_plan.json` |
| `/gobierno/auditoria` (tabla, 25 filas) | 1218 | 0 | 32 | 131 | 27 | 12 | 6 | 2576 | 13 | `traza_auditoria.json` |

Evidencia: `trazas/resumen.json` y las ocho trazas (2 a 3,5 MB cada una).

Lectura:
- Ninguna pantalla tiene tareas largas (> 50 ms) en el hilo principal; la tarea más larga mide 34 ms. Con este volumen de datos no hay un problema de bloqueo del hilo principal que corregir.
- La matriz de Capacidad es la que más nodos DOM tiene (8659, tres veces las demás) y la que más cambia de diseño (CLS 0,479 en Lighthouse). Es la única candidata a mirar de cerca si crece el equipo.
- Las tablas están paginadas a 25 filas, así que estas trazas no sirven para decidir sobre virtualización: con ese tamaño de página no hay filas que virtualizar.
- La suma de `Scripting` del hilo principal es un orden de magnitud y no el costo de una pantalla: incluye la hidratación y las peticiones de la carga.

## 4. Estado al terminar

- Servidor de producción (`next start`, puerto 3100): detenido; el puerto se verificó libre antes de levantar la web de desarrollo.
- Navegadores de Playwright y Lighthouse: cerrados por los propios scripts. No quedan procesos de los scripts.
- Web de desarrollo (3100, `next dev`) y API de prueba (3101): levantadas y respondiendo (200), con la base `gibo-audit-db` (puerto 5434) en marcha. Siguen haciendo falta para continuar la auditoría y repetir los flujos. Se detienen con `herramientas/detener-entorno.ps1`.
- `git status` de `apps/` y `packages/`: limpio. El único efecto del build fue `next-env.d.ts` (restaurado).

## 5. Qué no se pudo evaluar, y por qué

- **Carga de archivos** (documentos de cierre y evidencias de tareas como archivo): no hay almacenamiento S3 en el entorno aislado (`POST /documents/upload` responde 503). Los documentos de cierre del flujo son enlaces.
- **Pasos 16 y 17** (controles GC4/GC5 y alta de documentos de cierre): completados por la API; la interfaz de esos dos pasos no se verificó de punta a punta.
- **Correos** (actas, restablecimientos): sin SMTP. **Asistente del portal:** no configurado, no hay conversaciones.
- **Rutas dinámicas con otros estados**, sesión expirada y estados de error de red: no se provocaron.
- **Flujos de rechazo y devolución** (Devolver, Rechazar, tarea devuelta): no se recorrieron; solo el camino feliz y los intentos prohibidos por la API.
- **Lighthouse:** no se midió móvil ni CPU ralentizada; no hay mediciones con otros roles (el integrante tiene más filas en Mi trabajo); LCP rápido no prueba que los datos hayan llegado a pantalla en ese momento.
- **Trazas:** no hay un conjunto con miles de filas (las tablas se paginan a 25); el clic en el encabezado de columna no se verificó que ordenara (solo se midió el tiempo posterior); `carga` en `resumen.json` incluye una espera fija de 3 s y no es un tiempo de carga.
- **Playwright MCP y Chrome DevTools MCP:** no disponibles en esta sesión; todo se hizo con scripts de Playwright y CDP directo.
- **Permisos:** solo se comprobaron 12 acciones prohibidas por la API y la visibilidad de 30 rutas; no es la matriz completa de 20 capacidades.
