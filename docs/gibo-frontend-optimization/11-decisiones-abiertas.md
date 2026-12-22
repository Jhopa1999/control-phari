# 11. Decisiones abiertas

Decisiones que la sección 18 del encargo no permite tomar sin autorización, y decisiones de producto que el diagnóstico no puede resolver con evidencia. Cada una tiene una recomendación (marcada con **★**), la alternativa que mantiene el comportamiento actual y qué bloquea si no se responde. Ninguna se ha implementado.

Tipo de autorización según la sección 18: **Identidad** (cambio de identidad corporativa), **Validaciones** (validaciones y reglas de negocio), **Permisos** (permisos y autenticación), **Contratos** (API y base de datos), **Dependencias y CI** (nuevas librerías o cambios de pipeline), **Producto** (no es una restricción de la sección 18, pero cambia lo que el usuario ve o hace).

## Resumen

| # | Decisión | Tipo | Recomendación ★ | Bloquea |
| ---: | --- | --- | --- | --- |
| D-01 | ¿Puede un líder crear usuarios por la API? (H-002) | Permisos | Restringir `POST /users` al jefe | M18, y cierra el crítico de permisos |
| D-02 | Bloquear en el cliente las pantallas fuera del menú del rol (H-003, H-004, H-014) | Permisos (presentación) | Aplicar `ModuleGate` y no pedir datos | Ola 6c |
| D-03 | Priorización: ¿precargar la evaluación vigente? (H-019) | Validaciones | Aviso «reemplaza la vigente», sin precargar | Ola 5c |
| D-04 | Rutas duplicadas y `/seguimiento/proyectos` (H-035, H-036) | Producto | Documentar la ruta canónica y no eliminar | Ola 6d |
| D-05 | Maestras en solo lectura para líder e integrante (H-044) | Permisos | Confirmar que es intencional; sin cambio | Ola 6d |
| D-06 | Menú: ¿solo plegar o reagrupar? (H-010) | Producto | Solo plegar y compactar | Ola 2b (la parte de agrupación) |
| D-07 | Ancho de contenido a 2560×1440 (H-011) | Producto | Ancho `wide` de 2200 px solo para tablas y matriz | Ola 2b |
| D-08 | Barra superior marino y otros cambios de identidad | Identidad | No cambiar la identidad | Nada |
| D-09 | Paleta de series para gráficos | Identidad | Diferir; usar tonos semánticos con etiqueta | Visualizaciones nuevas |
| D-10 | Herramientas: `check:tokens`, regresión visual en CI, Knip, retiro de `separator` | Dependencias y CI | Autorizar `check:tokens` y regresión visual; Knip como aviso | Olas 0 y 2 |
| D-11 | Formularios: acta por secciones y alta de solicitud como página (H-045, H-018) | Producto | Acta por secciones dentro del diálogo; alta como página después | Ola 5 |
| D-12 | Textos de error, ayudas y etiquetas | Validaciones (mensajes) | Autorizar textos, no reglas | Ola 5 |
| D-13 | Arquitectura: dividir vistas grandes, unificar asistente y chat, caché de datos (H-039 a H-042) | Producto | Ola 8 aparte, tras la aprobación visual | Ola 8 |
| D-14 | Documentación `docs/aplicacion` y registro de cambios en cada PR | Producto | Sí, según la regla de sincronía | Todos los PR |
| D-15 | Capacidad: agrupar y reducir chips de la matriz (H-024) | Producto | Agrupar por plantilla y chip solo si cambia; sin cambiar datos | Ola 6a |
| D-16 | Funciones nuevas fuera de alcance (Gantt, vistas guardadas, densidad por usuario, acciones masivas nuevas, botón global de creación) | Producto | No hacerlas ahora | Nada |

## Detalle

### D-01. Permiso de `POST /users` para el líder

- **Contexto.** `user.controller.ts` autoriza a administrador, jefe y líder para toda la clase y el método de creación no define `@Roles` propio. La documentación y la matriz de capacidades reservan «Invitar y gestionar el equipo» al jefe (`team.manage`). La prueba con un líder dio 201 (esperado 403). En la interfaz el líder no ve «Equipo y permisos». No se revisó el resto de la cadena de autorización (H-002).
- **Decisión que se pide.** ¿Debe poder crear usuarios el líder?
- **★ Recomendación.** No: añadir `@Roles(RoleCode.JEFE_AREA)` al método con una prueba Jest, regenerar el contrato si cambia la documentación del endpoint y actualizar el MCP si afecta al catálogo (regla `55-sincronia-api-mcp-docs.md`). Limpiar los 4 usuarios `auditoria.l.*` del entorno aislado.
- **Alternativa que mantiene hoy.** Aceptar que el líder crea usuarios y corregir la documentación y el resumen de Swagger.
- **Qué pide autorización.** Permisos y, si cambia el decorador, un cambio de API (contrato).
- **Bloquea.** M18 no se aprueba mientras siga abierta. No bloquea el resto.

### D-02. Rutas que el rol no tiene en su menú

- **Contexto.** Con administrador, siete pantallas abren sin bloqueo (`/demanda/solicitudes`, `/seguimiento/portafolio`, `/seguimiento/proyectos`, `/seguimiento/semanal`, `/administracion/frameworks`, `/gobierno/mis-permisos`, `/administracion/maestras`) y Mi trabajo muestra el 403 de la API en bruto. La API rechaza correctamente; no se observó fuga de datos. Además, con integrante y líder hay peticiones que el rol no puede satisfacer (H-014).
- **Decisión.** ¿Se bloquea en el cliente con el estado «No tienes acceso a esta pantalla» y se dejan de pedir los datos?
- **★ Recomendación.** Sí, con `ModuleGate`/`NoAccessNotice`, ya usados para `/administracion/ia`. Los permisos no cambian (la API sigue siendo la fuente de verdad). Lo que cambia es lo que ve el administrador al escribir esa URL.
- **Alternativa que mantiene hoy.** Dejar las pantallas como están y solo mejorar el texto del error.
- **Qué pide autorización.** Permisos, en su dimensión de presentación. Confirmar que ningún flujo documentado necesita que el administrador entre a esas pantallas.
- **Bloquea.** Ola 6c.

### D-03. Priorización: evaluación vigente frente a formulario vacío

- **Contexto.** El formulario se abre vacío aunque ya existe una evaluación vigente (H-019).
- **Decisión.** Precargar la evaluación vigente o avisar que la nueva la reemplaza.
- **★ Recomendación.** Aviso «Una nueva evaluación reemplaza la del 22 dic 2026». No cambia datos, solo informa.
- **Alternativa.** Precargar: facilita corregir, pero cambia el flujo (qué se envía por defecto) y puede registrar evaluaciones sin que la persona revise cada campo.
- **Qué pide autorización.** Reglas de negocio si se elige precargar.
- **Bloquea.** Ola 5c.

### D-04. Rutas duplicadas y pantalla placeholder

- **Contexto.** Dos URL montan la misma vista (`/administracion/maestras` y `/catalogs`; `/demanda/solicitudes/[id]` y `/seguimiento/portafolio/[id]`), y `/seguimiento/proyectos` es una pantalla sin ítem de menú (H-035, H-036).
- **★ Recomendación.** Documentar la ruta canónica y mantener las demás. No eliminar: pueden existir enlaces antiguos y correos.
- **Alternativa.** Redirigir las duplicadas y retirar el placeholder, con aviso previo.
- **Qué pide autorización.** Producto (eliminar funcionalidad no está permitido sin autorización).
- **Bloquea.** Ola 6d.

### D-05. Maestras en solo lectura para líder e integrante

- **Contexto.** H-044: confirmar que es intencional.
- **★ Recomendación.** Confirmar que es intencional y no cambiar nada.
- **Qué pide autorización.** Permisos, solo si la respuesta es «no».
- **Bloquea.** Ola 6d.

### D-06. Menú lateral: plegar o reagrupar

- **Contexto.** 8 grupos y 29 ítems; recorte a 1440×900 (H-010), por verificar en sesión limpia (07 §1). BL-027 y BL-030 piden validar la agrupación con el equipo antes de reagrupar.
- **★ Recomendación.** Cambio incremental: abrir por defecto el grupo activo, compactar el pie y, si no basta, bajar la cabecera de grupo a 24 px. No reagrupar ni renombrar.
- **Alternativa que exige rediseño.** Subgrupos de Administración o una pantalla de configuración con navegación propia; requiere prueba con personas.
- **Qué pide autorización.** Producto (arquitectura de información).
- **Bloquea.** Solo la parte de reagrupación; el plegado avanza en la ola 2b.

### D-07. Ancho de contenido a 2560×1440

- **Contexto.** Tope de 1760 px: queda un margen de 280 px por lado (H-011).
- **Opciones.** (a) Mantener. (b) ★ Añadir `wide` de 2200 px para tablas y la matriz de Capacidad; formularios y lectura siguen en 960 y 720. (c) Quitar el tope de las tablas.
- **★ Recomendación.** (b). Una tabla de pocas columnas a 2200 px se alarga, y la sección 10 del encargo pide evitar que eso ocurra, así que `wide` solo se aplica a tablas con prioridad P3 visible y a Capacidad.
- **Qué pide autorización.** Es un cambio visible; no es una restricción de la sección 18.
- **Bloquea.** Ola 2b (solo este punto).

### D-08. Identidad: barra superior marino y otros cambios

- **Contexto.** `identidad-color-menu.md` §8 deja la «opción C» (barra superior marino) sin decidir. El lienzo `#EBF0F7` ya está adoptado.
- **★ Recomendación.** No cambiar la identidad: este plan no depende de ello.
- **Qué pide autorización.** Identidad.
- **Bloquea.** Nada.

### D-09. Paleta de series para gráficos

- **Contexto.** No hay librería de gráficos; las visualizaciones son barras y tarjetas. Un gráfico con varias series necesita más de cinco tonos distinguibles, que la identidad no define.
- **★ Recomendación.** Diferir. Mientras tanto, series por posición y etiqueta, con tonos semánticos solo para atención. Si se aprueba una librería o una paleta, derivar los tonos de `--primary`, `--info`, `--success`, `--warning` con contraste ≥ 3:1 en los dos temas, medidos.
- **Qué pide autorización.** Identidad (colores nuevos) y Dependencias (librería).
- **Bloquea.** Cualquier visualización nueva.

### D-10. Herramientas, dependencias y CI

- **Contexto.** El encargo pide evaluar Stylelint, Storybook y Knip. No existen en el proyecto; instalarlos modifica `package.json`.
- **★ Recomendación.**
  1. Autorizar `check:tokens` (script de Node propio, sin dependencias) y regresión visual con Playwright (ya instalado) como job paralelo ([10 §6.2](10-plan-de-implementacion.md)).
  2. Knip en CI como aviso, tras configurar puntos de entrada (e2e importa `lib/`).
  3. Retirar `ui/separator.tsx` y `@radix-ui/react-separator` si Knip se confirma y nada generado los usa.
  4. No instalar Stylelint ni Storybook ahora (04 §7.4).
- **Alternativa.** Hacer la regresión con el ejecutor de la auditoría y comparación manual.
- **Qué pide autorización.** Dependencias y CI.
- **Bloquea.** Ola 0 (línea base) y el cierre de la ola 2.

### D-11. Formularios largos y alta de solicitud

- **Contexto.** El acta de reunión tiene 33 campos en un diálogo (H-045). Triage y Priorización miden unos 2000 px y la ficha va debajo (H-018). `design-system-desktop.md` §16 propone el alta de solicitud como página; hoy es diálogo.
- **★ Recomendación.** Acta con secciones y navegación interna, sin cambiar campos ni orden de datos enviados; ficha de Triage y Priorización como panel lateral con formulario en dos columnas. El alta como página queda para una ola posterior.
- **Alternativa que exige rediseño.** Acta en pasos y alta como página ahora.
- **Qué pide autorización.** Producto: cambia dónde ve el usuario la ficha y cuántos pasos ve. No toca validaciones.
- **Bloquea.** PR 5a y 5b.

### D-12. Textos de errores, ayudas y etiquetas

- **Contexto.** El estándar pide mensajes específicos y comprensibles ([06 §4.3 y §4.5](06-estandares-tablas-y-formularios.md)). Cambiar el texto de un mensaje no cambia la regla.
- **★ Recomendación.** Autorizar textos (mensajes de error, ayudas, etiquetas, vacíos) sin cambiar condiciones de validación, límites ni códigos de error del servidor. Los mensajes que vienen de la API se mapean en el cliente; el contrato no cambia.
- **Qué pide autorización.** Validaciones (solo mensajes).
- **Bloquea.** Ola 5.

### D-13. Arquitectura frontend

- **Contexto.** 5 vistas de más de 1000 líneas, 17 archivos con más de 15 `useState`, duplicados entre asistente y chat, datos sin caché compartida (H-039 a H-042).
- **★ Recomendación.** Ola 8 aparte, después de la aprobación visual, una vista por PR y sin reescribir. No añadir SWR ni React Query sin justificar con medición (`useResource` ya existe en 5 archivos).
- **Qué pide autorización.** Producto y, si se añade una librería, Dependencias.
- **Bloquea.** Ola 8.

### D-14. Documentación de la aplicación en cada PR

- **Contexto.** Esta fase de auditoría no escribe en `docs/aplicacion`. La regla `55-sincronia-api-mcp-docs.md` exige actualizar `frontend-pantallas.md` y `changelog.json` cuando cambia la interfaz. H-043 (cifras del menú) está en esa carpeta.
- **★ Recomendación.** Sí, en cada PR de implementación, más la corrección de H-043.
- **Bloquea.** Los PR.

### D-15. Matriz de Capacidad

- **Contexto.** H-024: el chip se repite en todas las celdas; 8659 nodos DOM; `role=grid` frente a tabla.
- **★ Recomendación.** Mostrar el chip solo si el estado difiere de «Holgura», agrupar por plantilla por defecto y reservar la altura. Los datos y reglas de capacidad no cambian.
- **Alternativa que exige rediseño.** Reconstruir la matriz o virtualizarla.
- **Qué pide autorización.** Producto: cambia lo que se ve por defecto.
- **Bloquea.** Ola 6a (la parte de agrupación; la reserva de altura no).

### D-16. Funciones nuevas

- **Contexto.** El diagnóstico y las plataformas de referencia sugieren cronograma (Gantt), vistas guardadas, densidad por usuario, acciones masivas nuevas, botón global de creación, librería de gráficos. La sección 9 del encargo prohíbe crear funcionalidades sin autorización.
- **★ Recomendación.** No hacerlas en este encargo. Se registran como propuestas ([01 §8](01-referencias-e-investigacion.md)).
- **Bloquea.** Nada.

## Cómo se responde

Una respuesta por número (D-xx: ★ / alternativa / otra). Mientras una decisión esté abierta, su tarea queda fuera del PR y el resto de la ola avanza. Las decisiones D-10 y D-14 se piden antes de la ola 0 porque afectan a todos los PR.
