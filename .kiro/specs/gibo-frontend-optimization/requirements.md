# Documento de requisitos: optimización integral del frontend y la experiencia de usuario de GIBO

## Introducción

Esta especificación convierte el encargo «GIBO — Auditoría, rediseño y optimización integral de Frontend y UX/UI» (`docs/gibo-frontend-optimization/00-encargo-original.md`) en requisitos verificables. Parte del diagnóstico ya realizado (22 módulos, 49 rutas, 598 mediciones, 44 hallazgos: 2 críticos, 5 altos, 23 medios, 14 bajos) y de la propuesta de sistema de diseño, estándares y plan por olas de la carpeta `docs/gibo-frontend-optimization/` (documentos 03 a 11).

Conclusión del diagnóstico que gobierna el alcance: GIBO ya tiene un sistema de diseño reconocible (0 clases de paleta cruda en 341 archivos, `PageHeader` en 43 vistas, 0 desbordamientos en 598 mediciones). El trabajo es **cerrar la brecha entre lo especificado y lo usado**, no rehacer la interfaz. Ningún módulo alcanza hoy 95/100 (promedio 88,9) y dos tienen un error crítico abierto (M13 por H-001, M18 por H-002).

### Alcance

- Dentro: presentación, estructura de pantallas, componentes compartidos, tokens, accesibilidad, rendimiento de la interfaz y pruebas de la web (`apps/web`, `e2e/`, `scripts/`, `docs/gibo-frontend-optimization/`, y `docs/aplicacion/frontend-pantallas.md` y `changelog.json` cuando cambie la interfaz, según D-14).
- Fuera: reglas de negocio, validaciones, permisos y autenticación, contratos de API, base de datos, identidad corporativa, cambio de framework, despliegue a producción y funciones nuevas (Gantt, vistas guardadas, densidad por usuario, acciones masivas nuevas, botón global de creación, librería de gráficos). Quedan registradas como propuestas (D-16).

### Glosario

- **Hallazgo (H-xxx):** defecto o inconsistencia de `08-matriz-de-hallazgos.md`.
- **Decisión (D-xx):** autorización pendiente de `11-decisiones-abiertas.md`. Una decisión abierta bloquea solo su tarea.
- **Ola:** grupo de cambios de `10-plan-de-implementacion.md`, con uno o más PR.
- **Módulo (M01 a M22):** unidad de auditoría y de calificación de `09-matriz-de-calificaciones-iniciales.md`.
- **Error crítico:** error de funcionalidad, accesibilidad, seguridad o permisos que impide aprobar el módulo (sección 16 del encargo), o una regresión de un flujo principal.
- **Puerta de calidad:** conjunto de controles que cada PR cumple antes de pedir su unión (`design.md`, sección «Puerta de calidad»).
- **Puerta de módulo:** ciclo de verificación posterior a intervenir un módulo (`design.md`, sección «Puerta de módulo»).

## Requisitos

### Requisito 1: Inventario y diagnóstico completos

**Historia de usuario:** Como responsable del producto, quiero que cada ruta, pantalla, diálogo y estado de GIBO tenga un estado de revisión documentado, para saber qué se evaluó y qué no.

#### Criterios de aceptación

1. El inventario SHALL listar el 100 % de las rutas (49 de 49), los módulos (22) y los diálogos y paneles abiertos (54), cada uno con un estado de revisión.
2. WHEN una pantalla no pueda evaluarse, THE diagnóstico SHALL registrar el motivo y no atribuirle calificación inferida.
3. THE diagnóstico SHALL separar lo medido (axe-core, Lighthouse, trazas, capturas) de lo estimado, y marcar las estimaciones como tales.
4. THE documentación SHALL listar los estados que no se pudieron provocar (modo `jwt`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, sesión expirada, flujos de rechazo y devolución, acciones destructivas, teclado, volumen) y cada uno SHALL tener una tarea que lo cierre o lo convierta en hallazgo.
5. THE módulos M01, M17 y M22 SHALL tener su captura revisada pantalla por pantalla antes de intervenirlos, porque su base de calificación es 88 por falta de esa revisión.

### Requisito 2: Restricciones obligatorias del encargo

**Historia de usuario:** Como propietario del producto, quiero que ningún cambio de diseño altere el comportamiento del negocio, para no introducir regresiones funcionales.

#### Criterios de aceptación

1. THE implementación SHALL NOT modificar reglas de negocio, validaciones (condiciones, límites, códigos de error del servidor), permisos, autenticación, contratos de API ni base de datos.
2. THE implementación SHALL NOT eliminar funcionalidades, rutas ni componentes con uso demostrado.
3. THE implementación SHALL NOT cambiar la paleta, la tipografía de marca (`Inter`, `Montserrat 700`), el logotipo ni el menú marino.
4. THE implementación SHALL NOT añadir dependencias ni cambios de CI sin la autorización de D-10; IF la autorización falta, THEN la tarea afectada SHALL usar la alternativa documentada que no toca `package.json`.
5. WHEN una mejora requiera tocar una restricción de este requisito, THE agente SHALL documentarla, solicitar autorización con la decisión D-xx correspondiente y dejar esa tarea fuera del PR.
6. THE cambios SHALL NOT incluir despliegues a producción ni exponer credenciales; el entorno de pruebas SHALL ser el entorno aislado (puertos 3100 y 3101, base `gibo-audit-db`).
7. THE resultados de pruebas y calificaciones SHALL provenir de ejecuciones reales; no se SHALL simular ni ajustar notas manualmente.

### Requisito 3: Sistema de diseño centralizado con tokens

**Historia de usuario:** Como desarrollador frontend, quiero una única fuente de tokens y de variantes, para que ningún módulo tenga su propio sistema de diseño.

#### Criterios de aceptación

1. THE `globals.css` SHALL definir los tokens nuevos `--overlay`, `--shadow-pop`, `--shadow-modal` y `--container-reading`, `--container-form`, `--container-fluid` para los temas claro y oscuro, sin cambiar el valor de ninguna variable existente.
2. WHEN se complete la tarea de tokens, THE código de `apps/web/src` SHALL contener 0 usos de `bg-black/40`, `before:bg-white`, `shadow`, `shadow-sm`, `shadow-md` y `shadow-lg` (línea base: 3 colores directos y 17 sombras), salvo excepciones con comentario.
3. THE usos de `max-w-[...]` SHALL bajar de 75 a un máximo de 15, todos con comentario de excepción o pertenecientes a la API de `DialogContent`.
4. THE usos de `text-[10px]` y `text-[11px]` SHALL bajar de 9 a 0.
5. THE radios SHALL seguir la regla por rol de `design.md` (control `rounded-md`, contenedor `rounded-xl`, intermedio `rounded-lg`, interior `rounded-sm`, círculo `rounded-full`) y SHALL NOT hacerse un reemplazo masivo de los 176 usos de `rounded-lg`; solo se corrigen los que la clasificación demuestre que contradicen la regla.
6. THE escala de alturas de control en escritorio SHALL ser 32, 36 y 40 px; WHERE exista `h-11` sin prefijo responsivo (9 líneas), THE tarea SHALL decidir por línea si es intencional y documentarlo.
7. THE ejecución de `npm run check:tokens` SHALL no empeorar ninguna métrica respecto a la línea base y SHALL pasar a bloqueante, regla por regla, al cerrar la ola que la corrige.
8. THE contraste de cualquier token nuevo SHALL medirse en los dos temas y SHALL ser ≥ 4,5:1 para texto y ≥ 3:1 para componentes de interfaz y bordes de control.
9. THE velo `--overlay` SHALL mantener legible el contenido tras el diálogo; el diálogo no es translúcido, por lo que el contraste de su texto no cambia.

### Requisito 4: Tipografía, espaciado y geometría

**Historia de usuario:** Como usuario, quiero que los textos, márgenes y tamaños sean coherentes en todas las pantallas, para reconocer la jerarquía sin esfuerzo.

#### Criterios de aceptación

1. THE tamaño mínimo de texto SHALL ser 12 px en toda la interfaz.
2. THE `h1` SHALL medir 20 px y la cabecera de página 56 px en el 100 % de las pantallas con `PageHeader` (hoy 43 vistas); la medición SHALL repetirse al cerrar cada ola.
3. THE números en columnas, KPI y contadores SHALL usar `tabular-nums`.
4. THE espaciado SHALL usar la escala de base 4 px de `design.md`; THE usos de `gap-5`, `p-5`, `p-6` y valores arbitrarios SHALL medirse en la línea base y no aumentar.
5. THE anchos de página SHALL ser los tres tokens `fluid` (1760 px), `form` (960 px) y `reading` (720 px); IF D-07 se aprueba, THEN existirá un cuarto ancho `wide` de 2200 px aplicado solo a tablas con columnas de prioridad P3 y a la matriz de Capacidad.
6. THE ítem de menú SHALL medir 32 px y la cabecera de grupo 28 px; THE barra superior 48 px; THE KPI 64 px.

### Requisito 5: Estructura global coherente

**Historia de usuario:** Como usuario, quiero saber dónde estoy y qué puedo hacer sin explicación adicional, para trabajar más rápido.

#### Criterios de aceptación

1. WHEN el jefe de área abra cualquier pantalla de la app activa a 1366×768 y a 1440×900 en una sesión limpia, THE menú lateral SHALL mostrar sin desplazamiento la cabecera de cada grupo de la app activa y al menos el encabezado «Workspace»; la medición SHALL usar captura y `getBoundingClientRect` del último ítem visible (H-010).
2. THE grupo del menú que contiene la ruta activa SHALL permanecer abierto siempre.
3. WHEN la ruta sea transversal (`/perfil`, `/cambiar-contrasena`, `/asistente*`, Gobierno, Administración), THE indicador de contexto de la barra superior SHALL mostrar su propia sección y NOT la última app usada (H-007).
4. THE acciones globales de la barra superior SHALL estar dentro de un landmark con nombre accesible (H-032).
5. THE visibilidad de cada ítem del menú SHALL seguir coincidiendo con los módulos del servidor en jefe, líder e integrante; esta coincidencia SHALL verificarse tras cada cambio del menú.
6. THE encabezado de página SHALL seguir el patrón: migas solo en detalle, `h1` a la izquierda, acción primaria a la derecha, descripción de una línea solo si aporta, trazo de marca; THE filtros globales SHALL ir en `Toolbar` debajo del encabezado.
7. THE pantalla que nombre una solicitud, fase o tarea SHALL mostrar su código con `IdChip` (regla transversal 15).
8. THE área de contenido SHALL conservar márgenes de 16, 24 y 32 px según el ancho y 16 px entre bloques desde `lg`.
9. THE reagrupar o renombrar el menú, crear subgrupos de Administración o un selector de empresa SHALL NOT hacerse sin la autorización de D-06.

### Requisito 6: Componentes compartidos estandarizados

**Historia de usuario:** Como desarrollador, quiero un solo componente por patrón, para mantener consistencia y reducir duplicados.

#### Criterios de aceptación

1. THE `Avatar`, `ProgressBar`, `ProgressCell`, `CodeCell`, `GroupHeading`, `RequirementRow`, `DueBadge` y `Field` SHALL existir en una sola implementación en `components/`; las copias locales SHALL retirarse y sus usos importar el componente compartido.
2. THE acciones por registro SHALL usar `RowActions` en Activos, Maestras, Áreas, Procesos y Equipo, con una acción principal y el resto en «Más acciones» (H-021).
3. THE Aprobaciones SHALL seguir un único patrón de jerarquía: acción afirmativa rellena, negativa con contorno, el resto en el menú «…» (H-020).
4. THE paginación SHALL tener una implementación, o una regla documentada sobre cuándo se usa `ListPager` y cuándo `DataTablePagination`.
5. THE `Tabs` SHALL NOT emitir `aria-controls` hacia un panel que no esté en el DOM (H-001).
6. THE `animate-*` y `transition-*` decorativos SHALL llevar `motion-reduce:`; la revisión SHALL cubrir las 27 animaciones frente a los 50 `motion-reduce:` actuales.
7. THE cada componente interactivo SHALL definir reposo, hover, foco visible, seleccionado, deshabilitado o `unavailable`, cargando y error cuando aplique; el estado SHALL NOT depender solo del color.
8. THE cambio de un componente compartido SHALL NOT alterar su comportamiento observable salvo el que el requisito indique.
9. THE sombras, velo y radios de los componentes `ui/dialog`, `ui/sheet`, `ui/dropdown-menu`, `ui/select` y `ui/tooltip` SHALL usar los tokens del Requisito 3.

### Requisito 7: Tablas legibles y consistentes

**Historia de usuario:** Como usuario que consulta listados, quiero tablas fáciles de leer, filtrar y recorrer, para encontrar información sin desplazamientos innecesarios.

#### Criterios de aceptación

1. THE 19 vistas que usan `ui/table` directamente SHALL migrarse a `DataTable`, conservando columnas, datos, orden y el nombre accesible que usan las pruebas e2e.
2. THE columnas numéricas SHALL alinearse a la derecha con `tabular-nums`, THE texto y los estados a la izquierda, y THE cabecera SHALL seguir la alineación de su columna.
3. THE valor vacío SHALL mostrarse con «—» y no con una celda en blanco.
4. THE textos extensos SHALL truncarse con `title` o `line-clamp` sin ensanchar la tabla; el contenido completo SHALL estar en el detalle.
5. THE fechas y números SHALL formatearse con las utilidades de `lib/format.ts`; una búsqueda de `toLocaleDateString` e `Intl.` en `app/` SHALL no devolver formateo propio en vistas migradas.
6. THE toda lista que pueda superar 25 filas SHALL paginarse (25 por página; opciones 50 y 100) con rango y total.
7. WHEN haya filtros activos, THE «Limpiar filtros» SHALL aparecer y devolver el foco a la búsqueda; WHEN no los haya, SHALL no mostrarse.
8. THE filtro de Maestras SHALL aplicar al elegir y mostrar el nombre del catálogo, no el código interno (H-030); THE columnas de Portafolio SHALL repartirse sin truncar el título con espacio libre (H-023).
9. WHEN se migre una vista, THE filas visibles medidas a 1366×768 y a 1440×900 SHALL ser ≥ las del presupuesto de diseño (estándar de 40 px: 12 filas a 1366×768 y 15 filas a 1440×900; compacta de 32 px: 15 y 19; dos líneas de 52 px: 9 y 11).
10. THE tabla con una a dos columnas útiles SHALL presentarse como lista y SHALL NOT ocupar el ancho completo por llenar espacio.
11. THE acciones masivas SHALL existir solo donde ya existen (aprobar en lote); no se crean nuevas.
12. THE virtualización SHALL NOT implementarse salvo que una medición con datos de volumen muestre más de 200 filas renderizadas o más de 5000 nodos DOM en la vista.

### Requisito 8: Formularios ordenados y seguros

**Historia de usuario:** Como usuario que registra o edita información, quiero formularios agrupados con acciones claras, para completar la tarea sin perder datos.

#### Criterios de aceptación

1. THE formularios SHALL usar `Field`, `FormCard`, `FormSectionsLayout`, `FormActionBar` y `DialogBody`, con etiqueta encima del control, ayuda de una línea y error bajo el campo con `aria-invalid` y `aria-describedby`.
2. THE formularios de más de 10 campos SHALL ser página o tener secciones con navegación interna; THE rejilla SHALL tener como máximo 2 columnas.
3. WHEN el usuario esté en Triage o Priorización, THE botón de la acción principal SHALL estar visible sin desplazar la página a 1366×768 (barra `FormActionBar` fija) (H-017).
4. THE formulario de Triage y Priorización SHALL medir menos de 1200 px de alto a 1440×900 con la ficha como panel lateral (línea base: unos 2000 px) (H-018), sujeto a D-11.
5. THE acta de reunión SHALL presentar sus 33 campos en secciones con navegación interna sin cambiar los campos ni los datos enviados (H-045), sujeto a D-11.
6. WHEN un formulario con cambios sin guardar se cierre o se abandone, THE sistema SHALL pedir confirmación; la cobertura actual SHALL inventariarse y completarse en formularios de página y en diálogos de más de 5 campos.
7. THE errores de validación SHALL decir qué falla y cómo corregirlo; THE texto SHALL cambiar solo con la autorización de D-12 y SHALL NOT cambiar las condiciones, los límites ni los códigos del servidor.
8. WHEN se envíe un formulario con errores, THE foco SHALL ir al primer campo con error y `FormError` (`role="alert"`) SHALL listar los errores enlazados a su campo.
9. THE orden de tabulación SHALL coincidir con el orden visual, sin `tabIndex` positivo; Enter SHALL enviar salvo en `textarea`; Esc SHALL cerrar el diálogo y pedir confirmación si hay cambios.
10. THE valores predeterminados SHALL ser los que ya fija la regla de negocio y SHALL NOT cambiarse.
11. WHEN una acción sea destructiva, THE confirmación SHALL nombrar el objeto afectado y la consecuencia, con el foco inicial en «Cancelar».
12. THE Priorización SHALL avisar «Una nueva evaluación reemplaza la del {fecha}» cuando exista una evaluación vigente, sin precargarla, salvo decisión contraria en D-03 (H-019).

### Requisito 9: Estados e interacciones comprensibles

**Historia de usuario:** Como usuario, quiero entender siempre qué ocurre en la pantalla, para no actuar a ciegas.

#### Criterios de aceptación

1. THE cada pantalla y componente SHALL tener definido su comportamiento en los estados: cargando, sin información, error, éxito, advertencia, deshabilitado, seleccionado, hover, foco, sin permisos, sesión expirada, validación incorrecta, procesamiento, datos parciales y operación completada.
2. THE ninguna pantalla SHALL quedar en blanco ni mostrar una cadena técnica de la API; el 403 de Mi trabajo con administrador SHALL presentarse como estado «No tienes acceso a esta pantalla» (H-003).
3. WHILE los datos carguen, THE vista SHALL reservar la altura del contenido final; el CLS de Capacidad SHALL bajar de 0,479 a ≤ 0,1 (H-008), y Mi trabajo y Planificación SHALL reservar el espacio de los bloques tardíos (H-009).
4. WHEN una pantalla esté vacía, THE `EmptyState` SHALL medir ≤ 160 px sin acción o ≤ 200 px con acción, explicar qué ocurre y no repetir la acción de la cabecera (H-012, H-022).
5. THE `ErrorState` SHALL distinguir 403, 404 y red, y ofrecer «Reintentar».
6. THE elementos que no son interactivos SHALL NOT parecerlo (cursor, subrayado, hover), y los interactivos SHALL tener foco visible.
7. THE acciones no disponibles por regla de negocio SHALL seguir usando `unavailable` con el motivo visible; THE `disabled` se reserva para carga y bloqueo técnico.
8. WHERE D-02 se apruebe, THE siete pantallas de H-004 SHALL mostrar el estado «sin acceso» al administrador y NOT solicitar datos; la API SHALL seguir siendo la fuente de verdad del permiso.
9. THE peticiones que el rol no puede satisfacer SHALL condicionarse a las capacidades de `/me/permissions` (H-014), sin cambiar permisos.
10. THE `error.tsx`, `global-error.tsx`, `not-found.tsx`, `RouteGuard` en modo `jwt` y la sesión expirada SHALL evaluarse y cada uno SHALL quedar con evidencia o con hallazgo.

### Requisito 10: Experiencia de escritorio y resoluciones

**Historia de usuario:** Como usuario de computador, quiero que GIBO aproveche el espacio de mi pantalla, para ver más información sin desplazarme.

#### Criterios de aceptación

1. THE interfaz SHALL verificarse en 1280×720, 1366×768, 1440×900, 1920×1080 y 2560×1440, y con zoom 80, 100, 125 y 150 %.
2. THE ninguna medición SHALL registrar desbordamiento horizontal del documento ni elementos fuera de la vista (línea base: 0 en 598).
3. THE ningún diálogo SHALL sobresalir de la vista a 1280×720.
4. THE ficha de solicitud SHALL reducir su altura de 3114 px reorganizando «Cierre del proyecto» y «Ejecución» en la columna con espacio (H-027); la medida final SHALL registrarse.
5. WHEN se agrupe la matriz de Capacidad, THE chip SHALL mostrarse solo cuando el estado difiera de «Holgura» y THE agrupación por plantilla SHALL ser el valor por defecto, sin cambiar datos ni reglas (H-024, sujeto a D-15).
6. THE adaptación a móvil y tableta SHALL conservarse: menú en panel, tablas a tarjetas, objetivos de 44 px.
7. THE patrones móviles SHALL NOT aplicarse a escritorio cuando reduzcan la productividad (por ejemplo, `h-11` sin prefijo responsivo).

### Requisito 11: Accesibilidad

**Historia de usuario:** Como persona usuaria con tecnologías de apoyo, quiero poder operar GIBO con teclado y lector de pantalla, para trabajar en igualdad de condiciones.

#### Criterios de aceptación

1. THE axe-core SHALL ejecutarse sobre las 220 pantallas (173 claro, 47 oscuro) y los 54 diálogos de la línea base y SHALL reportar 0 violaciones críticas y 0 serias.
2. THE reglas `aria-valid-attr-value`, `label-content-name-mismatch`, `target-size` y `region` SHALL reportar 0 nodos tras la ola 1 (H-001, H-005, H-006, H-032).
3. THE nombres accesibles de enlaces y botones con texto visible SHALL empezar por ese texto; THE objetivos de puntero SHALL medir ≥ 24 px en escritorio (WCAG 2.5.8).
4. THE `color-contrast` SHALL seguir en 0 nodos en los dos temas.
5. THE navegación por teclado SHALL cubrir el recorrido completo de al menos los flujos de Solicitudes, Triage, Aprobaciones y Mi trabajo, con foco visible y orden lógico; THE `Ctrl+K` SHALL evaluarse.
6. THE secciones con el mismo rol SHALL tener nombre distinto (Documentos de cierre, H-033).
7. THE logotipo del menú SHALL cargarse con prioridad (H-034).
8. THE información SHALL NOT transmitirse solo por color.

### Requisito 12: Rendimiento

**Historia de usuario:** Como usuario, quiero pantallas que respondan sin saltos, para que la interfaz se sienta estable.

#### Criterios de aceptación

1. THE Lighthouse (producción, 3 corridas, mediana) SHALL mantener ≥ 96 de rendimiento y 100 de accesibilidad, buenas prácticas y SEO en las 7 pantallas conformes, y SHALL llevar Capacidad de 80 a ≥ 90.
2. THE trazas de Chrome SHALL registrar 0 tareas de más de 50 ms en las 8 pantallas medidas (línea base: máximo 34 ms).
3. THE nodos DOM de la matriz de Capacidad SHALL medirse antes y después (línea base: 8659) y SHALL no aumentar.
4. THE peticiones duplicadas del shell SHALL medirse en producción antes de actuar (H-016); IF persisten, THEN se compartirán resultados sin añadir una librería de caché sin medición que lo justifique.
5. THE medición «después» SHALL repetirse al cerrar las olas 2, 6 y 7.

### Requisito 13: Rediseño módulo por módulo con puerta de avance

**Historia de usuario:** Como responsable de calidad, quiero que cada módulo se cierre con evidencia antes de pasar al siguiente, para que un error no se propague.

#### Criterios de aceptación

1. WHEN se intervenga un módulo, THE agente SHALL ejecutar la aplicación, navegar sus pantallas, realizar pruebas funcionales, capturar evidencias, comparar antes y después, corregir inconsistencias y verificar que no se afectaron otros módulos (puerta de módulo).
2. WHILE exista un error crítico introducido por los cambios en un módulo, THE agente SHALL NOT iniciar el módulo siguiente.
3. THE orden de módulos SHALL seguir `10-plan-de-implementacion.md` §4: M02, M13, M04, M18, M19, M20, M01, M07 y M08, M06, M09, M11, M12/M14/M15/M16, M03/M05/M10, M17/M21/M22.
4. THE cada módulo SHALL cerrar con un informe actualizado en `docs/gibo-frontend-optimization/modulos/` que enumere los hallazgos cerrados, los que quedan abiertos y los límites de evidencia.
5. THE módulos con una decisión abierta SHALL avanzar en lo que no depende de ella y registrar lo bloqueado.
6. THE ningún módulo SHALL aprobarse con errores críticos de funcionalidad, accesibilidad, seguridad o permisos; M18 SHALL permanecer no aprobado mientras D-01 siga abierta.

### Requisito 14: Pruebas funcionales y de permisos

**Historia de usuario:** Como responsable del producto, quiero la prueba de que las funciones existentes siguen operando, para liberar con confianza.

#### Criterios de aceptación

1. THE suite `npm run test:e2e` (60 specs) SHALL pasar completa al cerrar cada ola, sin omitir, deseleccionar ni debilitar ninguna prueba existente.
2. THE `flujos-por-rol.mjs` SHALL repetir el flujo de 23 pasos (registrar → triage → priorización → aprobación → plan → ejecución → cierre) con jefe, líder, integrante y administrador, y SHALL terminar con 23 de 23 OK.
3. THE matriz de permisos (30 rutas × 4 roles) y las 12 acciones prohibidas SHALL producir el mismo resultado que la línea base (11 de 12 rechazadas), salvo el cambio autorizado por D-01.
4. THE specs nuevas SHALL cubrir los flujos no cubiertos (rechazos, devoluciones, escritura en formularios, acciones destructivas) y SHALL añadirse solo en la fase de estados.
5. THE `npm run typecheck`, `npm run build`, el lint de la web, `npm run test:unit` y `npm run check:encoding` SHALL pasar antes de cada PR.
6. THE pruebas de la API y del MCP SHALL ejecutarse solo si un PR toca esas carpetas; esta especificación no las toca salvo D-01.

### Requisito 15: Regresión visual

**Historia de usuario:** Como revisor, quiero detectar cambios visuales no intencionados, para aprobar solo los deseados.

#### Criterios de aceptación

1. WHERE D-10 se apruebe, THE proyecto de Playwright `visual` SHALL capturar 20 pantallas × 2 temas × 2 resoluciones (1440×900 y 1366×768) con el jefe, más 10 capturas con integrante y administrador (90 en total), y 24 capturas ampliadas (1920×1080 y 2560×1440, 6 pantallas) en ejecución nocturna.
2. THE capturas SHALL usar datos determinísticos del cargador de `herramientas/datos-prueba`, reloj fijo, `animations: 'disabled'`, `caret: 'hide'`, `reducedMotion: 'reduce'`, fuentes cargadas (`document.fonts.ready`) y máscaras en regiones dinámicas.
3. THE umbrales iniciales SHALL ser `threshold` 0,2 y `maxDiffPixelRatio` 0,002, calibrados con 20 ejecuciones sobre el mismo commit sin falsos positivos antes de volverse bloqueantes.
4. THE líneas base SHALL generarse solo en Linux de CI con la versión de Chromium de `@playwright/test`; no se SHALL aceptar líneas base de Windows.
5. WHEN un cambio visual sea intencionado, THE PR SHALL incluir la línea base nueva y la captura antes/después en su descripción; ninguna línea base se SHALL actualizar automáticamente.
6. IF D-10 no se aprueba, THEN la regresión de cada ola SHALL hacerse con `herramientas/ejecutor-auditoria-visual.mjs` y comparación manual antes/después, y el hecho SHALL registrarse como limitación.

### Requisito 16: Calificación verificable

**Historia de usuario:** Como propietario, quiero notas por módulo justificadas con evidencia, para decidir si el módulo está listo.

#### Criterios de aceptación

1. THE cada módulo SHALL calificarse de 0 a 100 con la rúbrica de la sección 16 (visual 20 %, UX 20 %, información 15 %, sistema de diseño 15 %, funcionalidad 10 %, espacio 10 %, accesibilidad 5 %, rendimiento 5 %).
2. THE nota final SHALL calcularse con la misma regla que la inicial (base más deducciones por hallazgo abierto: crítica 20, alta 10, media 5, baja 2); la nota SHALL NOT ajustarse a mano.
3. THE objetivo SHALL ser ≥ 95 por módulo; IF un módulo queda por debajo, THEN el informe SHALL documentar la causa (restricción de la sección 18, decisión pendiente o límite de evidencia) y la optimización SHALL continuar mientras sea viable.
4. THE cada nota SHALL citar la evidencia «después» (captura revisada, medición o resultado de prueba).
5. THE veredicto SHALL ser «no aprobado» con cualquier hallazgo crítico abierto, sin importar el total.

### Requisito 17: Documentación y evidencias

**Historia de usuario:** Como equipo, quiero documentación al día, para retomar el trabajo en cualquier punto.

#### Criterios de aceptación

1. THE carpeta `docs/gibo-frontend-optimization/` SHALL contener y mantener: inventario, diagnóstico, sistema de diseño, estándares de componentes, estándares de tablas y formularios, informe por módulo, matriz de hallazgos, plan de implementación, evidencias antes y después, resultados de pruebas, matriz de calificaciones inicial y final, e informe ejecutivo final.
2. WHEN un PR cambie la interfaz, THE PR SHALL actualizar `docs/aplicacion/frontend-pantallas.md` y `changelog.json` (D-14) y mantener las matrices 08 y 09 (hallazgos cerrados y nota con evidencia).
3. THE evidencias «después» SHALL guardarse en `docs/gibo-frontend-optimization/evidencias/despues/` con el mismo esquema de nombres que `antes/` y un `INDICE.md`.
4. THE textos y mensajes de commit SHALL estar en español con tildes, UTF-8 sin BOM, y `npm run check:encoding` SHALL pasar.
5. THE cambios de API SHALL NOT ocurrir en esta especificación; IF D-01 se aprueba, THEN el cambio SHALL seguir la regla `55-sincronia-api-mcp-docs.md` (contrato, cliente, MCP, documentación y Jest).
6. THE descripción de cada PR SHALL indicar qué se tocó en contrato, MCP y documentación, o por qué no hacía falta.

### Requisito 18: Calidad de arquitectura frontend sin librerías nuevas

**Historia de usuario:** Como mantenedor, quiero reducir duplicados y código sin uso con cambios incrementales, para que el frontend siga siendo mantenible.

#### Criterios de aceptación

1. THE cambios SHALL ser incrementales; no se SHALL reescribir ningún componente funcional si una mejora acotada basta.
2. THE `npm run check:tokens` SHALL implementarse como script de Node sin dependencias nuevas (D-10).
3. WHERE D-10 autorice Knip, THE herramienta SHALL ejecutarse como aviso, con puntos de entrada configurados (e2e importa `lib/`), antes de retirar `ui/separator.tsx` y `@radix-ui/react-separator`.
4. THE Stylelint y Storybook SHALL NOT instalarse en esta especificación; se reevalúan tras la ola 4.
5. THE división de las vistas de más de 1000 líneas, la unificación de `assistant/` y `chat/` y la caché de datos (H-039 a H-042) SHALL tratarse como ola 8 aparte (D-13), una vista por PR, después de la aprobación visual, y no bloquean la rúbrica.

### Requisito 19: Decisiones abiertas y autorización

**Historia de usuario:** Como propietario, quiero decidir lo que toca mis restricciones, para que nada se cambie sin mi aprobación.

#### Criterios de aceptación

1. THE tareas que dependan de una decisión SHALL declararla (`Requiere D-xx`) y SHALL quedar fuera del PR mientras la decisión esté abierta.
2. THE D-10 y D-14 SHALL obtenerse antes de la ola 0, porque afectan a todos los PR.
3. THE recomendación ★ de cada decisión SHALL aplicarse solo tras la respuesta expresa del propietario.
4. WHEN una decisión se responda, THE agente SHALL registrarla en `11-decisiones-abiertas.md` con fecha y respuesta, y desbloquear sus tareas.
5. THE H-002 (permiso de `POST /users`) SHALL permanecer como decisión de seguridad del propietario y SHALL NOT resolverse en un PR visual.

### Requisito 20: Criterios de aceptación final

**Historia de usuario:** Como propietario, quiero una lista objetiva de cierre, para saber cuándo termina el encargo.

#### Criterios de aceptación

1. THE encargo SHALL darse por terminado SOLO cuando se cumplan todos los puntos siguientes, cada uno con su evidencia:
   1. 22 de 22 módulos y 49 de 49 rutas inventariados.
   2. Cada pantalla con un estado de revisión documentado.
   3. Sistema de diseño centralizado (tokens y variantes en una fuente) y `check:tokens` bloqueante sin excepciones sin comentario.
   4. Componentes compartidos sin duplicados de la lista del Requisito 6.
   5. 19 vistas de tabla migradas y formularios organizados según los Requisitos 7 y 8.
   6. Navegación clara: Requisito 5 cumplido.
   7. 0 desbordamientos críticos en la matriz de resoluciones y zoom.
   8. Estados de interfaz implementados o documentados como no evaluables con su motivo.
   9. Funcionalidades existentes operando: Requisito 14 cumplido.
   10. Flujos principales probados: 23 de 23 pasos por rol.
   11. Evidencias visuales antes y después de cada módulo intervenido.
   12. 0 errores críticos abiertos, salvo los que dependen de una decisión del propietario (H-002) y estén documentados como bloqueo.
   13. Bloqueos y limitaciones documentados, incluida la lista de módulos bajo 95 con su causa.
2. THE informe ejecutivo final SHALL declarar lo medido, lo estimado y lo no evaluado, sin afirmar aprobaciones sin evidencia.
