# 07. Estructura global de la aplicación

Fase 4 del encargo (sección 8): menú lateral, barra superior, encabezado de página y área de contenido. Es una propuesta. No modifica código. Tokens en [04](04-sistema-de-diseno.md), componentes en [05](05-estandares-componentes.md). Hallazgos de origen: H-007, H-010, H-011, H-016, H-031, H-032, H-034 y el informe [M02](modulos/workspace-shell.md).

## 1. Estado verificado

| Elemento | Medida y fuente |
| --- | --- |
| Menú lateral | 240 px; carril de 56 px; 8 grupos y 29 ítems (`NAV_GROUPS`); ítem de 32 px, cabecera de grupo de 28 px; marino en ambos temas; pie con usuario (en desarrollo, selector «Usuario actual (dev)») |
| Aplicaciones | Dos reales (Demanda y Chat) y una anunciada (Service Desk, no navegable). Los grupos Gobierno y Administración son transversales y viven bajo la sección «Workspace» |
| Barra superior de escritorio | 48 px, `sticky`, `z-30`, desde `lg`: selector de aplicación, migas «Workspace › {app}», buscador `Ctrl+K`, Asistente, Chat con contador, Notificaciones con contador, menú de usuario; filete degradado de 2 px |
| Barra móvil | 56 px, menú en panel lateral (`MobileNav`) |
| Cabecera de página | `PageHeader`: 56 px con una línea de descripción, trazo de marca; H1 de 20 px en todas las pantallas |
| Área de contenido | `main` con `px-4 md:px-6 xl:px-8 py-4`; `PageLayout` `fluid` 1760 px centrado |
| Sin desbordes | 0 desbordamientos horizontales en 598 mediciones (incluidos 375 px y zoom 150 %) |

Medido en sesión limpia (jefe, `dev-header`, `localStorage` vacío, Chromium, sin el paso (c) de la cabecera de 24 px). El «por verificar» se resuelve así: el corte de la captura de auditoría se reproduce al heredar el estado guardado o al estar en una ruta de Gobierno o Administración, no en las rutas de la app.

| Ruta (1440×900) | Antes: contenido / alto visible del menú | Después |
| --- | --- | --- |
| `/demanda/solicitudes` | 749 / 749 (cabe) | 787 / 787, sin desplazar |
| `/gobierno/auditoria` y `/administracion/maestras` | 1035 / 749 (se desplaza; último ítem 278 px por debajo) | 787 / 787, sin desplazar; 128 px libres bajo el último ítem |
| `/perfil` | 749 / 749 | 787 / 787 |

A 1366×768: `/demanda/solicitudes` pasa de 673 / 617 (se desplaza) a 655 / 655 (cabe); en Gobierno y Administración pasa de 1035 / 617 a 667 / 655 (12 px de desplazamiento, criterio M4 aceptado). El pie de desarrollo mide 65 px (antes 103 px). Mediciones y capturas antes/después, en claro y oscuro: `.agents/tasks/ola2-bl102/evidencia-2b/` (`medidas-antes.json`, `medidas-despues.json`).

## 2. Menú lateral

### 2.1 Qué se conserva

Anchura de 240 px y carril; fondo marino; ítem activo con `--sidebar-active`, barra de 3 px e icono; cabeceras de grupo plegables con recuerdo del estado; visibilidad según permisos (el menú coincide con los módulos del servidor en jefe, líder e integrante, medido en 03 §3); agrupación por propósito de trabajo (Demanda, Ejecución, Seguimiento, Activos y conocimiento) con transversales aparte.

### 2.2 Qué se corrige (incremental)

| Problema | Corrección | Hallazgo |
| --- | --- | --- |
| Se recortan Gobierno y Administración a 1440×900 | (a) Abrir por defecto solo el grupo que contiene la ruta activa y el primero de la app; (b) el pie en producción es de una línea; (c) si tras (a) y (b) no cabe, reducir la cabecera de grupo a 24 px. El grupo con la ruta activa siempre queda abierto | H-010 |
| La sombra de desplazamiento ya existe (`nav-scroll-shadow`), pero el usuario no sabe cuántos grupos hay | Mantener plegado los grupos secundarios y mostrar el número de ítems visibles al plegar solo si la medición lo justifica | H-010 |
| Texto de 11 px en la insignia del menú | 12 px | H-031 |
| Barra activa con `before:bg-white` | Token `sidebar-accent-foreground` (hecho en la 2a; verificado en la 2b) | I-10 |
| Logotipo con advertencia de LCP | `priority` o `loading="eager"` | H-034 |

Criterio de aceptación: a 1366×768 y a 1440×900, con el jefe, sesión limpia y sin desplazar el menú, se ven la cabecera de cada grupo de la app activa y al menos el encabezado «Workspace». Se mide con captura y con `getBoundingClientRect` del último ítem visible.

### 2.3 Qué exigiría rediseño (no se hace sin autorización)

- **Reagrupar o reordenar los grupos** (BL-027/BL-030 pide validar con el equipo antes). La agrupación actual sigue el flujo registrar → priorizar → aprobar → planificar → ejecutar → seguir, y el diagnóstico no encontró confusión medible. Ver D-06.
- Cambiar «Administración» (9 ítems) en subgrupos o en una pantalla de configuración con navegación propia. Es la opción más probable si el menú sigue largo; requiere probar con personas.
- Renombrar ítems (por ejemplo «Indicadores» bajo «Ejecución»): es un cambio de arquitectura de información.

### 2.4 Preguntas de la sección 20 sobre el menú

| Pregunta | Respuesta |
| --- | --- |
| ¿Está correctamente ubicado? | Sí: a la izquierda, fijo, con las secciones por frecuencia de uso (tareas diarias arriba) |
| ¿Es necesario? | Cada ítem corresponde a una ruta real; «Reporte semanal» y «Bitácora» comparten permiso (`log`) pero son dos pantallas |
| ¿Es comprensible? | Etiquetas en español claro; «Controles» (marcos de gobierno) y «Maestras» pueden requerir ayuda: por validar con usuarios |
| ¿Tiene el tamaño adecuado? | Ítems de 32 px y grupo de 28 px son densos pero legibles; el recorte es de cantidad, no de tamaño |
| ¿Está alineado? | Iconos de 16 px y texto alineados en una columna |
| ¿Es consistente? | Mismo comportamiento de plegado en todos los grupos |
| ¿Facilita el trabajo? | Sí, salvo el recorte en pantallas de 900 px de alto |
| ¿Hay mejor manera? | Fijar «Favoritos» por usuario: se descarta (función nueva); reagrupar: ver D-06 |

## 3. Barra superior

### 3.1 Qué se conserva

Altura de 48 px; selector de aplicación a la izquierda; migas; buscador `Ctrl+K` compacto; Asistente, Chat y Notificaciones con contadores y nombre accesible; menú de usuario. La barra clara con filete degradado cumple la identidad (steering 25).

### 3.2 Qué se corrige

| Problema | Corrección | Hallazgo |
| --- | --- | --- |
| El contexto «Workspace › {app}» depende del historial: en Perfil, Mi permisos o rutas transversales muestra la última app usada, no la sección real | Rutas transversales muestran su propio contexto: «Workspace › Cuenta» (`/perfil`, `/cambiar-contrasena`), «Workspace › Gobierno» y «Workspace › Administración». `WorkspaceCrumbs` ya resuelve Gobierno y Administración por ruta; el hueco es `/perfil`, `/asistente*` y las rutas fuera del menú, que hoy usan `lastAppId` | H-007 |
| La barra de acciones del encabezado no está en un landmark con nombre | Envolver las acciones de la barra en `<nav aria-label="Acciones globales">` (o `role="banner"` en el contenedor) | H-032 |
| Contador de Notificaciones en 85 (captura) | Revisar que «85» sea un tope visual real y que el nombre accesible diga «85 notificaciones sin leer»; no se cambia la lógica | por verificar |

### 3.3 Elementos que no se agregan

Empresa activa: **no aplica**. GIBO tiene una sola organización por despliegue y la identificación del contexto es el área del usuario, que ya está en el menú de usuario; añadir un selector sería una función nueva. Acciones globales de creación («+ Nuevo») y accesos rápidos: el buscador `Ctrl+K` ya cubre la navegación por código. Un botón de creación global se evalúa solo si el flujo de uso lo pide (D-16).

### 3.4 Distribución

Izquierda: selector de aplicación y migas. Derecha: buscador, Asistente, Chat, Notificaciones y usuario, en ese orden (de menos a más personal). Se mantiene. El interruptor de tema claro/oscuro está en la cabecera del menú lateral (icono de sol en la captura); no se duplica en la barra superior.

### 3.5 Preguntas de la sección 20 sobre la barra

| Pregunta | Respuesta |
| --- | --- |
| ¿Está correctamente ubicado? | Sí: contexto a la izquierda, herramientas a la derecha |
| ¿Es necesario? | Sí; las migas aportan contexto solo si son correctas (H-007) |
| ¿Es comprensible? | Chat y Notificaciones con iconos y contador; los nombres accesibles contienen el texto visible |
| ¿Tamaño adecuado? | 48 px: suficiente; 56 px en móvil |
| ¿Alineado? | Los iconos comparten línea base y tamaño |
| ¿Consistente? | Mismo orden en todas las pantallas |
| ¿Facilita el trabajo? | El buscador por código evita navegar por menús |
| ¿Hay mejor manera? | Barra marino (opción C de `identidad-color-menu.md`): se descarta por ahora, cambia la identidad (D-08) |

## 4. Encabezado de página

Patrón único, ya implementado en `PageHeader` (43 vistas). Se conserva:

1. Migas (solo en detalle), una línea `text-meta`, solo los ancestros.
2. Fila principal: `h1` de 20 px a la izquierda; acciones a la derecha; la acción primaria al final.
3. Descripción de una línea, solo cuando aporta (qué es la pantalla o dónde se continúa).
4. `meta` (badges y metadatos) solo en detalle.
5. Trazo de marca de 2 px.

Reglas adicionales:

- **Código visible.** Toda pantalla que nombre una solicitud, fase o tarea incluye su `IdChip` en el encabezado o en `meta` (regla transversal 15).
- **Filtros globales de la pantalla** van en `Toolbar`, debajo del encabezado, no dentro de la cabecera.
- **Indicadores de contexto** (estado de la solicitud, proceso) en `meta`, no en un bloque aparte.
- **Descripción repetida.** La descripción no repite el título ni el menú. Se revisa pantalla por pantalla en cada ola de módulos; por ejemplo, en Solicitudes la descripción remite a Portafolio y eso se conserva porque lleva a una decisión.
- **Acciones de la cabecera y del vacío no se duplican** (Bitácora, Reporte semanal).
- La cabecera no es pegajosa: el h1 se desplaza.

| Pregunta (sección 20) | Respuesta |
| --- | --- |
| ¿Ubicado y alineado? | Sí: título y acciones en la misma fila, alineados al borde del contenido |
| ¿Necesario y comprensible? | Título sí; descripción solo si aporta; trazo de marca es decorativo y mínimo, se conserva por identidad |
| ¿Tamaño? | Medido: H1 de 20 px y 56 px de alto en todas las pantallas |
| ¿Consistente? | 43 vistas con `PageHeader`; 3 sin él por diseño (Chat y dos componentes) |
| ¿Facilita el trabajo? | La acción primaria queda a la derecha en todas |
| ¿Hay mejor manera? | Encabezado de 40 px sin descripción: se descarta, la descripción orienta a quien llega por primera vez |

## 5. Área de contenido

### 5.1 Qué se conserva

Márgenes de 16, 24 y 32 px según el ancho; 16 px entre bloques desde `lg`; tres anchos de página; panel lateral derecho de 320 y 360 px cuando la vista lo pide; maestro-detalle de 320, 340 y 380 px.

### 5.2 Qué se corrige

| Problema | Corrección | Hallazgo |
| --- | --- | --- |
| A 2560×1440 hay 280 px de margen por lado | Decidido en D-07 y aplicado en la ola 2a: `fluid` sigue en 1760 px, formularios y lectura en 960 y 720 px, y el ancho `wide` de 2200 px se usa solo en tablas con columnas P3 (Solicitudes, Activos, Documentos, Áreas y Maestras) y en la matriz de Capacidad semanal | H-011 |
| Poca ocupación con listas vacías (Mi trabajo, Recurrentes, Bitácora, Áreas) a 1440×900 | Medir con datos de volumen antes de actuar; si se confirma, acercar el vacío al encabezado | H-012 |
| Fichas largas (3114 px en la ficha de solicitud) | «Cierre del proyecto» y «Ejecución» en la columna con espacio; requisitos de cierre en tabla compacta | H-027 |
| Triage y Priorización: 2000 px en una columna | Dos columnas y ficha como panel lateral | H-018 |
| Valores de ancho sin escala | Tokens `--container-*` | H-038 |

### 5.3 Plantillas de pantalla (cuatro, ya existentes)

| Plantilla | Estructura | Pantallas |
| --- | --- | --- |
| Listado | Cabecera, `StatStrip` opcional, `Toolbar`, tabla con paginación | Solicitudes, Documentos, Activos, Auditoría, Maestras |
| Maestro-detalle | Cabecera, lista de 320 a 380 px, detalle con barra de acciones | Triage, Priorización, Planificación, Reuniones, Procesos |
| Detalle | Cabecera con migas, `meta`, columna principal y panel lateral | Ficha de solicitud, ficha de activo, tarea |
| Formulario | Cabecera, secciones con navegación interna, `FormActionBar` | Configuración, Agentes de IA, alta de solicitud (D-11) |

Capacidad, Portafolio y Planificación son vistas de trabajo propias con una matriz o cronograma; siguen la plantilla de listado en cabecera y barra de herramientas.

## 6. Resoluciones y zoom

Prioridad del encargo: 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440 y zoom del navegador.

| Resolución | Estado medido | Ajuste |
| --- | --- | --- |
| 1280×720 | `lg` y `xl` en el borde; sin desbordes | Verificar que el menú y la tabla cumplan los criterios con la altura de 720 px |
| 1366×768, 1440×900 | Filas visibles: ver 04 §6.2; recorte del menú a 900 px de alto | H-010 |
| 1920×1080 | El contenido llena el ancho | Sin cambios |
| 2560×1440 | 280 px de margen por lado | D-07 |
| Zoom 80 a 150 % | Sin elementos cortados en la medición | Se repite tras cada ola |

Móvil y tableta se mantienen como están (menú en panel, tablas a tarjetas, objetivos de 44 px).

## 7. Mejora incremental frente a rediseño

| Incremental | Exigiría rediseño |
| --- | --- |
| Plegar grupos por defecto y compactar el pie | Reagrupar el menú o crear subgrupos de Administración (D-06) |
| Contexto correcto en rutas transversales | Selector de contexto o empresa |
| Landmark con nombre en la barra | Barra superior marino (D-08) |
| Ancho `wide` para tablas en pantallas grandes (D-07) | Dos columnas de listado a 2560 px con vistas nuevas |
| Reorganizar la ficha de solicitud en columnas | Página de ficha con pestañas |

## 8. Qué pide autorización

| Tema | Decisión |
| --- | --- |
| Reagrupar el menú | D-06 |
| Tope de ancho en 2560 px | D-07 |
| Barra superior marino o cualquier cambio de identidad | D-08 |
| Bloquear rutas del administrador | D-02 |
| Rutas duplicadas y placeholder | D-04 |
