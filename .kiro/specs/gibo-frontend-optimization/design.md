# Documento de diseño: optimización integral del frontend y la experiencia de usuario de GIBO

## Visión general

El diseño no propone un sistema nuevo. GIBO ya tiene uno repartido en cuatro fuentes (`.kiro/steering/25-marca-gibo.md`, `apps/web/src/app/globals.css`, `docs/design/design-system-desktop.md`, `docs/design/identidad-color-menu.md`). Este diseño cierra la brecha entre lo especificado y lo usado con cambios incrementales, en el orden de la sección 15 del encargo, y fija cómo se prueba cada cambio.

Los detalles completos están en `docs/gibo-frontend-optimization/` y no se repiten aquí:

| Tema | Documento |
| --- | --- |
| Diagnóstico y cobertura de evidencia | `03-diagnostico-inicial.md` |
| Sistema de diseño (tokens, tipografía, geometría) | `04-sistema-de-diseno.md` |
| Componentes compartidos | `05-estandares-componentes.md` |
| Tablas, formularios y matriz de estados | `06-estandares-tablas-y-formularios.md` |
| Estructura global | `07-estructura-global.md` |
| Hallazgos y calificaciones | `08-matriz-de-hallazgos.md`, `09-matriz-de-calificaciones-iniciales.md` |
| Olas, regresión y riesgos | `10-plan-de-implementacion.md` |
| Decisiones pendientes | `11-decisiones-abiertas.md` |

### Principios de diseño

1. **Incremental.** Ninguna ola reescribe componentes funcionales. Las vistas de más de 1000 líneas no se dividen dentro de las olas visuales.
2. **Solo presentación.** Sin cambios de permisos, validaciones, contratos, reglas ni base de datos. Lo que los tocaría está en D-01 a D-16 y bloquea solo su tarea.
3. **Una fuente por decisión.** Cada decisión visual vive en un lugar: variable CSS, variante `cva` o componente compartido.
4. **Evidencia antes que opinión.** Cada afirmación de mejora lleva captura, medición o resultado de prueba. Las estimaciones se marcan como tales.
5. **Identidad intacta.** Paleta, tipografía de marca, logotipo, menú marino y tema claro y oscuro no cambian.
6. **Densidad de escritorio.** Se prioriza información útil visible a 1280×720 a 2560×1440; los patrones móviles no se aplican a escritorio.

### Restricciones de plataforma y arquitectura

- Monorepo con npm workspaces; la web es Next.js con TypeScript estricto, Tailwind 4, shadcn/ui y Radix. No se reemplaza ninguno.
- La web nunca accede a PostgreSQL ni usa Prisma. El frontend consume la API con el cliente tipado generado (`packages/api-client`); no se copian tipos a mano.
- Los `fetch` fuera del cliente tipado (SSE, subidas) siguen enviando `credentials: 'include'` y `X-Portal-Csrf: 1`. Este trabajo no los toca.
- Los IDs visibles (`PRY-0012`, `-F2`, `-T07`) se muestran con `IdChip`. Toda pantalla nueva o rediseñada que nombre una solicitud, fase o tarea incluye su código.
- Texto en español con tildes, UTF-8 sin BOM; commits con `git commit -F archivo`.

## Arquitectura del sistema de diseño

### Capas

```text
Tokens (globals.css: :root y .dark)
  → Utilidades de Tailwind (@theme, @theme inline, @utility)
    → Variantes de componentes (cva en components/ui/*)
      → Componentes compartidos (components/*: PageLayout, PageHeader, DataTable, Field, RowActions…)
        → Vistas por módulo (app/**)
```

Regla de dependencia: una capa solo usa la inferior. Una vista no escribe alturas, radios, sombras ni colores; los obtiene del componente. Un componente local que otro archivo repite se promueve a `components/`.

### Tokens

Solo se agregan variables; ninguna existente cambia de valor.

| Token | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--overlay` | `oklch(0.2 0.053 261.9 / 45%)` | `oklch(0 0 0 / 60%)` | Velo de diálogos y paneles (`bg-overlay`) |
| `--shadow-pop` | marino 8 % y 14 % | negro 30 % y 40 % | Menús desplegables, `Select`, tooltips |
| `--shadow-modal` | marino 10 % y 28 % | negro 40 % y 55 % | Diálogos y paneles laterales |
| `--container-reading` / `--container-form` / `--container-fluid` | 45 rem / 60 rem / 110 rem | igual | Anchos de `PageLayout` (`max-w-reading`, `max-w-form`, `max-w-fluid`) |

Los porcentajes de velo y sombra son punto de partida y se validan con capturas en los dos temas. `shadow-card` ya existe y no cambia. La barra activa del menú pasa de `before:bg-white` a `before:bg-sidebar-accent-foreground` (mismo color, sin cambio visual).

### Escalas normativas

| Dimensión | Regla |
| --- | --- |
| Tipografía | 12/13/14/16/20 px; mínimo 12 px; `h1` 20 px; `tabular-nums` en cifras |
| Espaciado | Base 4 px. Permitidos: `gap-1`, `1.5`, `2`, `3`, `4`, `6`; `p-2.5`, `3`, `4`. No `gap-5`, `p-5`, `p-6` ni valores arbitrarios sin comentario |
| Anchos | `fluid` 1760, `form` 960, `reading` 720 px; `wide` 2200 px solo si D-07 se aprueba |
| Radios | Control `rounded-md`; contenedor `rounded-xl`; intermedio `rounded-lg`; interior `rounded-sm`; círculo `rounded-full` |
| Sombras | `shadow-card`, `shadow-pop`, `shadow-modal`; una tarjeta lleva sombra o borde marcado, no ambos |
| Alturas de control (escritorio) | 32, 36 y 40 px; el objetivo táctil de 44 px solo con `pointer-coarse:` o bajo `md` |
| Capas (z-index) | 10 cabecera fija de tabla, 20 barra de acciones del formulario, 30 barra superior, 40 menú fijo, 50 diálogos, menús y tooltips. Se documenta; no se tokeniza |
| Densidad de tabla | `compact` 32, `default` 40, `twoline` 52; cabecera 36 |

### Presupuesto vertical de tablas (cálculo de diseño)

Filas visibles que debe cumplir cada vista migrada, con barra 48, relleno 16, cabecera de página 56, filtros 36 y paginación 49:

| Resolución | Compacta (32) | Estándar (40) | Dos líneas (52) |
| --- | ---: | ---: | ---: |
| 1280×720 | 13 | 10 | 8 |
| 1366×768 | 15 | 12 | 9 |
| 1440×900 | 19 | 15 | 11 |
| 1920×1080 | 24 | 19 | 15 |
| 2560×1440 | 36 | 28 | 22 |

Son cálculos; cada PR de tablas mide las filas reales y las compara.

## Estructura global

```text
AppShell
├─ AppSidebar (240 px; carril 56 px; 8 grupos, 29 ítems; marino)
│   ├─ cabecera con tema
│   ├─ grupos plegables (el de la ruta activa siempre abierto)
│   └─ pie compacto (usuario; selector de desarrollo solo en dev)
├─ Barra superior (48 px, sticky, z-30, desde lg)
│   ├─ selector de aplicación + WorkspaceCrumbs (contexto correcto en rutas transversales)
│   └─ Ctrl+K · Asistente · Chat · Notificaciones · Usuario (dentro de nav con nombre)
└─ main (px-4 md:px-6 xl:px-8 py-4)
    └─ PageLayout (fluid | form | reading) → PageHeader (56 px) → Toolbar → contenido
```

Cambios acotados (todos incrementales; la parte de agrupación depende de D-06):

| Elemento | Cambio | Hallazgo |
| --- | --- | --- |
| Menú | Abrir por defecto solo el grupo activo y el primero de la app; pie de una línea en producción; si no basta, cabecera de grupo de 24 px. Sin reagrupar ni renombrar | H-010 |
| Barra superior | Contexto propio en `/perfil`, `/cambiar-contrasena`, `/asistente*` y rutas fuera del menú; `nav aria-label="Acciones globales"` | H-007, H-032 |
| Contenido | Ancho `wide` solo para tablas con P3 y Capacidad (D-07); resto sin cambio | H-011 |
| Logotipo | `priority` | H-034 |
| Texto de 11 px | 12 px | H-031 |

### Plantillas de pantalla (cuatro, existentes)

| Plantilla | Estructura | Pantallas |
| --- | --- | --- |
| Listado | Cabecera, `StatStrip` opcional, `Toolbar`, tabla con paginación | Solicitudes, Documentos, Activos, Auditoría, Maestras |
| Maestro-detalle | Cabecera, lista de 320 a 380 px, detalle con barra de acciones | Triage, Priorización, Planificación, Reuniones, Procesos |
| Detalle | Cabecera con migas y `meta`, columna principal y panel lateral | Ficha de solicitud, ficha de activo, tarea |
| Formulario | Cabecera, secciones con navegación interna, `FormActionBar` | Configuración, Agentes de IA, acta (D-11) |

## Estándares

### Componentes

Reglas comunes (resumen de `05` §1): un componente, un lugar; variantes con `cva`; solo tokens semánticos; estados mínimos (reposo, hover, foco, activo, deshabilitado o `unavailable`, cargando, error); nunca solo color; `motion-reduce:` en animaciones; texto en español sin cadenas técnicas.

Trabajo sobre componentes (resumen de `05` §3):

| Acción | Componente |
| --- | --- |
| Crear | `components/avatar.tsx` (24, 32 y 40 px) |
| Mover a `components/` | `ProgressBar`, `ProgressCell`, `CodeCell`, `GroupHeading`, `RequirementRow` |
| Unificar | `DueBadge`, `Field`, `ListPager` y `DataTablePagination` (o documentar cuándo se usa cada uno) |
| Aplicar | `RowActions` en Activos, Maestras, Áreas, Procesos y Equipo; jerarquía de acciones en Aprobaciones |
| Corregir | `Tabs` sin `aria-controls` huérfano; sombras y velo de `dialog`, `sheet`, `dropdown-menu`, `select`, `tooltip` |
| Retirar (D-10) | `ui/separator.tsx` y `@radix-ui/react-separator` si Knip lo confirma |
| Fuera de alcance | Gantt, librería de gráficos, Storybook, Stylelint |

### Tablas

Anatomía fija dentro de una tarjeta: `Toolbar` → cabecera de 36 px fija si crece → cuerpo → `DataTablePagination`. Estados vacío, error y carga viven en la misma tarjeta.

| Tipo de dato | Alineación | Formato |
| --- | --- | --- |
| Código | Izquierda | `IdChip`, forma corta si el proyecto está a la vista |
| Título | Izquierda | `CellTitle`, truncado con `title` |
| Estado y prioridad | Izquierda | `StatusBadge` / `PriorityBadge` con etiqueta e icono |
| Persona | Izquierda | `Avatar` de 24 px y nombre |
| Fecha | Izquierda | `lib/format.ts`; la relativa solo complementa |
| Número, horas, % | Derecha | `tabular-nums`, unidad en cabecera, decimales fijos |
| Acciones | Derecha, última | `RowActions` |

Prioridades de columna con `@container`: P1 siempre; P2 desde 896 px de contenedor; P3 desde 1200 px. Ordenamiento solo en columnas ordenables, con `aria-sort`. Filtros: búsqueda primero, hasta 4 filtros visibles con etiqueta dentro del campo, resto en «Más filtros» con contador, «Limpiar filtros» solo si hay filtros activos. Virtualización diferida hasta medir (más de 200 filas o 5000 nodos DOM).

Migración de las 19 vistas en tres grupos: A (mayor volumen: Documentos, Controles, Capacidad, Panel, Mi trabajo), B (administración: Áreas, Procesos, Documentos de cierre, Tokens, Agentes de IA), C (restantes: Recurrentes, Indicadores, Ejecución de la ficha, Perfil, Compromisos).

### Formularios

| Contexto | Contenedor |
| --- | --- |
| Confirmación o motivo | Diálogo `sm` (`ConfirmDialog`, `ReasonDialog`) |
| 3 a 5 campos | Diálogo `md` |
| 6 a 10 campos | Diálogo `lg` en dos columnas |
| Más de 10 campos o varias secciones | Página (`PageLayout width="form"`) con `FormSectionsLayout` y `FormActionBar` |
| Ver o editar sin perder la lista | Maestro-detalle con panel lateral |

Rejilla de 2 columnas como máximo (`gap-x-6 gap-y-3`). Navegación interna a la izquierda desde `xl` con más de 3 secciones. `FormActionBar` fija: estado a la izquierda, «Cancelar» (`outline`) y acción principal a la derecha. La lógica de validación no cambia; solo cuándo y cómo se muestra el resultado. Los mensajes de error y ayuda cambian de texto únicamente con D-12.

### Estados (sección 12 del encargo)

| Estado | Tabla | Formulario | Vista |
| --- | --- | --- | --- |
| Cargando | `TableSkeleton` con altura final | Skeleton y botón `loading` | `PageFallback` con `h1`; altura reservada |
| Sin información | `EmptyState compact` | n/a | `EmptyState default` ≤ 160 px |
| Error | `ErrorState` con «Reintentar» (403, 404, red) | Error junto al campo y `FormError` | `ErrorState`; `error.tsx`, `global-error.tsx` |
| Sin permisos | `NoAccessNotice`, sin pedir datos | Solo lectura con motivo | `ModuleGate` (D-02) |
| Sesión expirada | Redirección a `/login` con mensaje | Borrador conservado si hay cambios | `RouteGuard` (modo `jwt`) |
| Procesando | Tabla atenuada y contador | Botón `loading` sin velo | `aria-busy` |
| Éxito | Toast y fila actualizada | Toast; cierre del diálogo | Toast |

## Puerta de calidad (cada PR)

| Control | Cómo |
| --- | --- |
| Compilación y tipos | `npm run typecheck`, `npm run build`, lint de la web |
| Pruebas de la web | Specs de `e2e/` de las vistas tocadas y `accessibility.spec.ts` |
| Pruebas completas | `npm run test:e2e` (60 specs, `workers: 1`) |
| Pruebas de scripts | `npm run test:scripts` si se toca `scripts/` |
| Tokens | `npm run check:tokens` sin empeorar |
| Regresión visual | Proyecto `visual` (o ejecutor de auditoría si D-10 no se aprueba): sin diferencias no aprobadas |
| Accesibilidad | axe en pantallas y diálogos tocados, sin violaciones nuevas |
| Antes y después | Dos capturas por pantalla a 1440×900 y 1366×768 en los dos temas |
| Filas y alturas | Filas visibles medidas contra el presupuesto vertical |
| Permisos | `flujos-por-rol.mjs` sin cambios de resultado (jefe, líder, integrante, administrador) |
| Documentación | `docs/aplicacion/frontend-pantallas.md`, `changelog.json` y matrices 08 y 09 |
| Codificación | `npm run check:encoding` |

## Puerta de módulo (regla de avance)

Después de intervenir cada módulo, en este orden:

1. Ejecutar la aplicación en el entorno aislado (puertos 3100 y 3101) con usuarios y datos de prueba.
2. Navegar todas sus pantallas, diálogos y paneles con los roles que lo usan.
3. Ejecutar las pruebas funcionales del módulo (specs e2e y flujo por rol).
4. Capturar la evidencia «después» con el mismo nombre que la «antes».
5. Comparar antes y después; corregir las inconsistencias.
6. Verificar que no se afectaron otros módulos (regresión visual de las pantallas que comparten el componente tocado, matriz de permisos).
7. Recalcular la nota con la regla de `09`, citando evidencia.

**Regla:** no se inicia el módulo siguiente mientras exista un error crítico introducido por los cambios. Un error es crítico si es de funcionalidad, accesibilidad (violación crítica o seria de axe), seguridad o permisos, o si rompe un flujo de los 23 pasos. Los errores críticos preexistentes que dependen de una decisión (H-002) se documentan como bloqueo y no detienen módulos no relacionados.

## Estrategia de pruebas

### Pirámide

| Nivel | Herramienta | Alcance | Cuándo |
| --- | --- | --- | --- |
| Estático | `typecheck`, lint, `check:tokens`, `check:encoding` | Todo `apps/web` y documentos | Cada PR |
| Unitario de scripts | `node --test "scripts/*.test.mjs"` | `check-tokens` y utilidades nuevas | Cada PR que toque `scripts/` |
| Componente y flujo | Playwright (`e2e/`, 60 specs) | Vistas tocadas y flujos principales | Cada PR (vistas) y CI (todas) |
| Accesibilidad | axe-core (`e2e/accessibility.spec.ts`, ejecutor de auditoría) | 220 pantallas y 54 diálogos | Cada PR (tocadas) y fase 9 (todas) |
| Visual | Playwright `toHaveScreenshot` (proyecto `visual`) | 90 capturas + 24 nocturnas | Cada PR de `apps/web/**` |
| Permisos y flujo | `flujos-por-rol.mjs` | 23 pasos × 4 roles, 30 × 4 rutas, 12 acciones prohibidas | Fin de cada ola |
| Rendimiento | Lighthouse (producción, 3 corridas), trazas de Chrome | 8 pantallas | Fin de las olas 2, 6 y 7 |
| Resolución y zoom | Ejecutor de auditoría visual | 598 mediciones | Fin de las olas 2, 6 y 7 |
| Manual | Teclado, lector de pantalla, estados de error | Flujos de la fase 8 | Fase 8 y 9 |

### Regresión visual

| Aspecto | Diseño |
| --- | --- |
| Proyecto | Proyecto de Playwright separado `visual` en `e2e/visual/`, sin alargar la suite funcional |
| Matriz | 20 pantallas × 2 temas × 2 resoluciones (1440×900 y 1366×768) = 80 con el jefe, más 10 con integrante y administrador. Nocturno: 6 pantallas × 2 resoluciones grandes × 2 temas = 24 |
| Pantallas | Panel, Mi trabajo, Solicitudes, ficha, Triage, Priorización, Aprobaciones, Planificación, Capacidad, Portafolio, Bitácora, Reuniones, Activos, Controles, Maestras, Equipo, Configuración, Agentes de IA, Auditoría, Chat |
| Determinismo | Datos del cargador de `herramientas/datos-prueba` (fechas fijas), `page.clock`, `animations: 'disabled'`, `caret: 'hide'`, `reducedMotion: 'reduce'`, `document.fonts.ready`, máscara en horas, contadores y avatares generados |
| Umbrales | `threshold` 0,2 (se baja a 0,1 si no hay falsos positivos); `maxDiffPixelRatio` 0,002; sin `maxDiffPixels`; 1 reintento; página completa solo en tablas con datos fijos |
| Entorno | Solo Linux de CI con la versión de Chromium de `@playwright/test`; líneas base en `e2e/visual/__screenshots__` |
| Cambios intencionados | Línea base nueva en el mismo PR y captura en la descripción; revisión humana; sin actualización automática |
| CI | Job paralelo `visual` filtrado por `paths: apps/web/**` (opción recomendada, 8 a 10 minutos de runner estimados, no medidos) |
| Calibración | 20 ejecuciones sobre el mismo commit en la ola 0; el job es informativo hasta que no haya falsos positivos |
| Alternativa si falta D-10 | `herramientas/ejecutor-auditoria-visual.mjs` y comparación manual antes y después |

### Datos y entorno

- Entorno aislado de `herramientas/arrancar-entorno.ps1` (base `gibo-audit-db`, puertos 3100 y 3101); nunca la base de desarrollo del usuario ni la de producción.
- Cuatro roles de prueba: jefe, líder, integrante y administrador. Los 4 usuarios `auditoria.l.*` del entorno se limpian solo si D-01 se responde.
- Datos determinísticos del manifiesto en `herramientas/datos-prueba` para la CI y las capturas.
- Si la IA, S3 o SMTP no están disponibles, la pantalla se marca «no evaluable» con el motivo.

### Cobertura nueva

Se añaden specs solo para lo que no está cubierto y solo en la fase de estados: rechazo y devolución, escritura en formularios, acciones destructivas con confirmación, sesión expirada y páginas de error. Nunca se omite ni se debilita una spec existente.

### Medición y calificación

- Todas las mediciones usan el mismo ejecutor que el diagnóstico para que «antes» y «después» sean comparables.
- La nota por módulo es base más deducciones por hallazgo abierto (crítica 20, alta 10, media 5, baja 2), recalculada con la regla de `09`. La base sube de 88 o 92 solo cuando hay captura «después» revisada, no por ajuste manual.
- Una pantalla sin evidencia «después» conserva el techo de procedimiento; el informe lo declara.

## Evidencias «después»

`docs/gibo-frontend-optimization/evidencias/despues/` repite la estructura de `antes/` (`auditoria-visual/`, `flujos/`, `lighthouse/`, `permisos/`) con los mismos nombres de archivo (`EV-VIS-…`, `EV-FLU-…`, `EV-LH-…`, `EV-PER-…`) y un `INDICE.md`. Formato WebP. Cada PR añade las capturas de las pantallas que toca.

## Decisiones de diseño y alternativas descartadas

| Decisión | Alternativa descartada | Motivo |
| --- | --- | --- |
| Conservar la identidad y los tokens existentes | Rediseñar la paleta o la barra superior marino | Restricción 18; D-08 |
| `check:tokens` propio en Node | Stylelint | El CSS propio son 310 líneas; la deuda está en clases de Tailwind |
| Capturas de pantallas reales | Storybook | Varias dependencias nuevas con Next 16 y Tailwind 4; se reevalúa tras la ola 4 |
| Tres alturas de control en escritorio | 44 px en escritorio | Reduce filas visibles; el encargo evita botones desproporcionados |
| Radio por rol, sin reemplazo masivo | Un solo radio | Botones de 36 px con 16 px parecen píldoras |
| `RowActions` (principal más «…») | Todos los botones visibles | No escala y ensancha la tabla |
| Panel lateral para la ficha en Triage y Priorización | Diálogo | Tapa la lista que se consulta |
| Estado vacío sin repetir la acción de la cabecera | Botón en ambos sitios | Información repetida |
| Sin virtualización hasta medir | Virtualizar ya | No hay medición con miles de filas |
| `ModuleGate` en el cliente para rutas fuera del menú (D-02) | Solo mejorar el texto del error | La API sigue siendo la fuente de verdad; evita peticiones inútiles |
| Job paralelo para la regresión visual | Dentro del job existente | Suma 3 a 5 minutos al camino crítico |

## Riesgos y mitigación

| Riesgo | Efecto | Mitigación |
| --- | --- | --- |
| Falsos positivos de regresión visual | PR bloqueados sin causa | Calibrar en la ola 0; umbral por razón; reintento; job informativo al inicio |
| La migración de tablas rompe una spec que busca selectores | Fallo de la CI | Conservar `role` y nombres accesibles; correr la spec de la vista antes del PR |
| El cambio de disposición en Triage y Priorización altera el flujo de uso | Rechazo del usuario | Captura previa y validación con el usuario antes de fusionar la ola 5 |
| Decisiones sin respuesta | Olas 5 y 6 detenidas | Cada decisión bloquea solo su tarea; se avanza en lo demás |
| `docs/aplicacion` desactualizada | Aviso del job `docs-sync` | Incluirla en la puerta de calidad |
| Sustitución de `max-w` cambia un ancho sin querer | Desbordamiento o reflujo | Verificar equivalentes con compilación y captura; si falta la utilidad, conservar el valor con comentario |
| 11 px a 12 px desborda chips estrechos | Texto cortado | Captura del menú, Reuniones y Chat antes de fusionar |
| Notas finales por debajo de 95 por falta de evidencia | Informe honesto con límites | Cerrar los estados no evaluados en la fase 8 |
| Estimaciones de esfuerzo | Desvío | Recalibrar al cerrar la ola 2 con las horas reales |

## Trazabilidad

| Fase del encargo (sección 15) | Ola del plan (`10`) | Requisitos | Tareas |
| --- | --- | --- | --- |
| 1 Inventario y diagnóstico | 0 y 1 | 1, 2, 11 | 1.x |
| 2 Sistema de diseño | 2a | 3, 4 | 2.x |
| 3 Estructura global | 2b | 5, 10 | 3.x |
| 4 Componentes compartidos | 3 | 6 | 4.x |
| 5 Tablas | 4 | 7 | 5.x |
| 6 Formularios | 5 | 8 | 6.x |
| 7 Módulo por módulo | 6 | 9, 10, 13, 16 | 7.x |
| 8 Estados e interacciones | 7 | 9 | 8.x |
| 9 Accesibilidad y rendimiento | 7 | 11, 12 | 9.x |
| 10 Pruebas funcionales | 7 | 14 | 10.x |
| 11 Regresión visual | 7 | 15 | 11.x |
| 12 Revisión final | 7 | 16, 17, 20 | 12.x |
| Aparte (arquitectura) | 8 | 18 | 13.x |

**Desvío respecto al orden de la sección 15.** Las correcciones de accesibilidad que no cambian la pantalla (ola 1: H-001, H-005, H-006, H-032, H-033, H-034, H-031, H-022) se ejecutan al final de la fase 1, antes del sistema de diseño. Cierran el único crítico de accesibilidad con riesgo bajo y no requieren decisión. La fase 9 repite y completa la verificación de accesibilidad sobre todo el producto.
