# 04. Sistema de diseño de GIBO (propuesta)

Fase 3 del encargo (sección 7). Es una propuesta: no modifica `apps/`, `packages/` ni `docs/aplicacion`. Parte del sistema que ya existe y lo contrasta con la evidencia del diagnóstico ([03](03-diagnostico-inicial.md), [08](08-matriz-de-hallazgos.md)). Las decisiones que piden autorización están en [11](11-decisiones-abiertas.md) y se citan aquí como D-xx.

## 1. Punto de partida y conclusión

GIBO ya tiene sistema de diseño. Está repartido en cuatro fuentes y esta propuesta no las reemplaza:

| Fuente | Qué fija |
| --- | --- |
| `.kiro/steering/25-marca-gibo.md` | Identidad, tokens de color, tipografía, reglas de contraste y de uso de color |
| `apps/web/src/app/globals.css` | 171 variables CSS en OKLCH (claro «Lienzo Claro», oscuro «Dark Tech»), utilidades `shadow-card`, `bg-brand-gradient`, `text-meta` |
| `docs/design/design-system-desktop.md` | Escala tipográfica, espaciado, tres anchos de página, tres densidades de tabla, formularios, diálogos, vacíos (PR A a E ya implementados) |
| `docs/design/identidad-color-menu.md` | Menú marino, filete degradado, contrastes medidos |

Conclusión: **no hace falta un sistema nuevo.** Hace falta cerrar la brecha entre lo especificado y lo usado. La evidencia de esa brecha:

| Medida (análisis estático, 341 archivos `.tsx`) | Valor | Lectura |
| --- | --- | --- |
| Clases de paleta cruda (`bg-blue-600`…) | 0 | El color ya está bajo control |
| Valores arbitrarios de Tailwind | 247 usos, 124 distintos | Hay valores sin escala, sobre todo anchos |
| `max-w-[...]` | 75 | El mayor foco de dispersión |
| `text-[10px]` / `text-[11px]` | 1 / 8 | Fuera de la escala (mínimo 12 px) |
| Radios | `rounded-lg` 176, `rounded-xl` 146, `rounded-md` 111, `rounded-sm` 52, `rounded` 11, `rounded-none` 6 | Sin regla por tipo de elemento |
| Sombras | `shadow-card` 94; `shadow-md` 8, `shadow-sm` 4, `shadow` 3, `shadow-lg` 2 | 17 usos fuera del token |
| Tablas | `DataTable` en 22 archivos; `ui/table` directo en 21 (19 vistas) | Dos sistemas de tabla (H-037) |
| Colores directos | `bg-black/40` (diálogo y panel), `before:bg-white` (menú) | Sin token de superficie de velo |

Sobre las «siete alturas de control» (I-06 del inventario): una revisión rápida de `h-11` muestra que la mayoría son variantes táctiles o móviles (`max-sm:h-11`, `max-md:h-11`, `pointer-coarse:`). Solo 9 líneas usan `h-11` sin prefijo responsivo (por ejemplo `equipo-view.tsx:816`, `task-dialog.tsx:344` y `:370`, `data-card-list.tsx:100`). La dispersión real de alturas es menor que la cifra bruta. El PR de tokens debe recontarla separando variantes táctiles (ver §6).

## 2. Qué se conserva, qué se corrige y qué se agrega

| Tema | Se conserva | Se corrige | Se agrega |
| --- | --- | --- | --- |
| Identidad | Paleta, `Inter` y `Montserrat 700`, logotipo, tema claro y oscuro, menú marino, filete degradado, `IdChip`, badges con etiqueta e icono | Nada de identidad | Token de velo (`--overlay`) |
| Color semántico | `success`, `warning`, `danger`, `info`, `neutral` con `*-subtle` y `*-border` | `bg-black/40` y `before:bg-white` por tokens | Paleta de series para gráficos (D-09, requiere autorización) |
| Tipografía | Escala 12/13/14/16/20 px, `text-meta`, `tabular-nums` | 9 usos de 10 y 11 px pasan a 12 px (H-031) | Tabla rol → clase (§4) y regla de prueba automática |
| Espaciado | Base de 4 px, `gap-4` entre bloques desde `lg`, `main` con `px-4 md:px-6 xl:px-8 py-4` | Márgenes que no usan la escala (se miden en el PR de tokens) | Escala permitida documentada |
| Anchos | `fluid` 1760, `form` 960, `reading` 720 en `PageLayout` | 75 `max-w-[...]` por utilidades con nombre (§5.3) | Tokens `--container-*` para los tres anchos |
| Radios | `--radius` 0,75 rem y su escala `sm/md/lg/xl` | Sin regla por tipo de elemento | Regla de radio por rol (§5.4) |
| Sombras | `shadow-card` | 17 usos de `shadow`, `shadow-sm`, `shadow-md`, `shadow-lg` | `shadow-pop` y `shadow-modal` (§5.5) |
| Alturas | Controles 36 px (`h-9`), `sm` 32, `lg` 40, objetivo táctil 40 a 44 px con `pointer-coarse` y móvil | Recontar `h-11` fuera de variantes | Tabla de alturas por componente (§6) |
| Densidad | Tabla 32/40/52, menú 32/28, barra superior 48, cabecera de página 56, KPI 64 | `h-[52px]` por la utilidad `h-13` | Presupuesto vertical por resolución (§6.2) |
| Tablas | `Table` con `density`, cabecera fija, `DataTable`, paginación de 25 | 19 vistas a `DataTable` (ola 4) | Nada nuevo |
| Formularios | `Field`, `FormSectionsLayout`, `FormCard`, `FormActionBar`, `DialogBody` | Barra de acción lejos de la decisión en Triage y Priorización (H-017) | Estándar de estados y pérdida de cambios (doc 06) |

**Qué no se agrega.** Un modo de densidad global elegido por el usuario (cuesta persistencia y duplica las pruebas visuales), una escala de espaciado propia distinta de la de Tailwind, Storybook y Stylelint (ver §7.4). La densidad compacta ya se resuelve por componente.

## 3. Identidad visual

Se conserva completa. Esta propuesta no cambia ningún color, tipografía ni logotipo (restricción 18 del encargo). Resumen de lo vigente, para que el resto del sistema se apoye en él:

| Rol | Token | Claro | Oscuro |
| --- | --- | --- | --- |
| Lienzo | `--background` | `#EBF0F7` | `#08152E` |
| Superficie | `--card`, `--popover` | blanco | marino derivado (L 0,245 y 0,265) |
| Superficie sutil | `--surface-subtle` | L 0,975 | L 0,215 |
| Texto | `--foreground`, `--muted-foreground` | marino `#0F2557`; L 0,46 | blanco; L 0,76 |
| Primario | `--primary` / `--primary-hover` | `#176BEB` / L 0,502 | igual |
| Enlace | `--link` | `#145CCB` | cian `#20BFD1` |
| Borde | `--border` / `--border-strong` / `--input` | marino 9 % / L 0,62 / L 0,60 | blanco 10 % / L 0,56 / L 0,58 |
| Semánticos | `success`, `warning`, `danger`, `info`, `neutral` con `-subtle`, `-border` | ver `globals.css` | ver `globals.css` |
| Menú | `--sidebar*` | marino | marino más profundo |

Reglas de uso que ya existen y se mantienen: texto azul con `text-link` y no con `text-primary` (4,47:1 sobre el lienzo); cian nunca como texto sobre fondo claro; significado nunca solo por color; foco con `--ring`; los dos temas se miden.

Estados visuales (hover, foco, deshabilitado, seleccionado, error) se derivan de los mismos tokens; la tabla completa está en [06 §5](06-estandares-tablas-y-formularios.md).

### 3.1 Correcciones de color

1. **Velo de diálogos y paneles.** Reemplazar `bg-black/40` (`ui/dialog.tsx`, `ui/sheet.tsx`) por un token:

   ```css
   :root { --overlay: oklch(0.2 0.053 261.9 / 45%); }   /* marino del lienzo oscuro, no negro puro */
   .dark { --overlay: oklch(0 0 0 / 60%); }
   /* en @theme inline: */ --color-overlay: var(--overlay);
   ```

   Uso: `bg-overlay`. Los porcentajes son punto de partida: el PR debe comprobar que el contenido tras el velo sigue legible y que el texto del diálogo conserva su contraste (el diálogo no es translúcido, por lo que su contraste no cambia).
2. **Barra del ítem activo del menú** (`before:bg-white`): usar `before:bg-sidebar-accent-foreground`, que ya vale blanco. Cero cambio visual.
3. **`themeColor` `#0F2557`** en `app/layout.tsx`: se queda. Lo exige la API de metadatos de Next.

### 3.2 Visualización de datos (gráficos)

No existe librería de gráficos: los indicadores son `StatTile`, `UtilizationBar`, `TaskProgress` y barras propias. Esta propuesta **no introduce una librería** ni nuevos tonos. Estándar para lo que existe:

- Cada barra o cifra lleva unidad, periodo y denominador visibles («12 de 15 horas, semana del 22 dic»).
- El tono semántico marca atención (`warning`, `danger`) y nunca es la única señal: siempre hay valor numérico o etiqueta.
- Las series múltiples se distinguen por posición y etiqueta antes que por color. Una paleta de series nueva es una extensión de identidad y queda en D-09.

## 4. Tipografía

Familias: `Inter` (interfaz, 400/500/600) y `Montserrat` 700 para `h1`, `h2` y `h3` (regla en `@layer base`). Monoespaciada solo en `IdChip` y códigos copiables.

| Rol | Clases | Tamaño / interlínea | Uso | Estado |
| --- | --- | --- | --- | --- |
| Título de página | `text-xl font-bold tracking-tight` | 20 / 28 | Un `h1` por vista | Vigente |
| Título de sección | `text-base font-semibold` | 16 / 24 | `Section`, listas de maestro-detalle | Vigente |
| Subsección | `text-sm font-semibold` | 14 / 20 | Bloques dentro de una tarjeta | Vigente |
| Cuerpo | `text-sm` | 14 / 20 | Celdas, campos, botones, `body` | Vigente |
| Meta y ayuda | `text-meta text-muted-foreground` | 13 / 18 | Descripción de página, ayudas, segunda línea de celda | Vigente |
| Etiqueta de tabla y chips | `text-xs font-medium` | 12 / 16 | Cabeceras de tabla, badges, contadores | Vigente |
| Valor de KPI | `text-xl font-semibold tabular-nums leading-6` | 20 / 24 | `StatTile` | Vigente |
| Cabecera de grupo del menú | `text-xs font-semibold tracking-wider uppercase` | 12 / 16 | `app-sidebar.tsx` | Vigente |
| Código visible | `IdChip` (`font-mono`) | según chip | `PRY-0012-T07` | Vigente |

Correcciones:

- Los 9 usos de `text-[10px]` y `text-[11px]` suben a `text-xs` (12 px). Cubre H-031 (menú, Reuniones, Chat). Riesgo de desborde en chips estrechos: comprobar con captura.
- No se añade un tamaño de 10 u 11 px a la escala. La regla es: mínimo 12 px.
- Todo número en columna, KPI o contador lleva `tabular-nums`. Se verifica con búsqueda de estas columnas en la migración de tablas.
- No hay títulos mayores de 20 px (solo 2 usos de `text-2xl`). Se mantiene: es coherente con la regla de la sección 4 del encargo contra títulos sobredimensionados. Los dos usos de `text-2xl` se revisan en el PR de tokens para ver si siguen la regla.

## 5. Geometría y distribución

### 5.1 Escala de espaciado (base 4 px)

| Utilidad | px | Uso permitido |
| --- | ---: | --- |
| `gap-1`, `gap-1.5` | 4, 6 | Etiqueta y control, icono y texto |
| `gap-2` | 8 | Entre controles de una barra, entre botones |
| `gap-3` | 12 | Título de sección y contenido; entre campos de formulario (`gap-y-3`) |
| `gap-4` | 16 | Entre bloques de página desde `lg` |
| `gap-6` | 24 | Entre bloques de página bajo `lg`; separación entre columnas de formulario (`gap-x-6`) |
| `p-2.5`, `p-3`, `p-4` | 10, 12, 16 | Relleno de KPI, tarjeta compacta, tarjeta estándar |

No se permiten `gap-5`, `p-5`, `p-6` ni valores arbitrarios (`gap-[14px]`) salvo comentario de excepción. **Línea base por medir**: el análisis estático actual no contó cuántos usos hay fuera de esta lista; el primer PR de la ola 2 la mide con el script `check:tokens` (§7.3) antes de corregir nada.

### 5.2 Marco de página

| Elemento | Medida vigente | Se mantiene |
| --- | --- | --- |
| Menú lateral | 240 px (`w-60`), modo carril 56 px (`w-14`) | Sí |
| Barra superior de escritorio | 48 px (`h-12`), `sticky`, `z-30`, desde `lg` | Sí |
| `main` | `px-4 md:px-6 xl:px-8 py-4` | Sí |
| Cabecera de página | 56 px (una fila) con trazo de marca de 2 px | Sí |
| Separación entre bloques | 16 px desde `lg`, 24 px antes | Sí |

### 5.3 Anchos de contenedor

Los tres anchos de `PageLayout` se convierten en tokens y los 75 `max-w-[...]` se reducen a utilidades con nombre. Con Tailwind 4 el espacio de nombres `--container-*` genera `max-w-*` y variantes de contenedor, sin plugin:

```css
@theme {
  --container-reading: 45rem;  /* 720 px: texto largo */
  --container-form: 60rem;     /* 960 px: formularios de página */
  --container-fluid: 110rem;   /* 1760 px: listas, tablas, paneles */
  --container-wide: 137.5rem;  /* 2200 px: tablas con columnas P3 y matriz de Capacidad (D-07) */
  --container-p3: 75rem;       /* 1200 px: umbral de las columnas P3, variante @p3: */
}
```

`PageLayout` pasa de `max-w-[1760px]` a `max-w-fluid`, `max-w-form` y `max-w-reading`. El resultado es idéntico. Aplicado en la ola 2a, con un cuarto ancho, `wide` (`max-w-wide`, 2200 px, centrado), decidido en D-07 y usado solo en Solicitudes, Capacidad semanal, Activos, Documentos, Áreas y Maestras. `--breakpoint-3xl: 112.5rem` sustituye `min-[1800px]:`. Tras la ola quedan 19 valores `max-w-[...]` en 17 líneas, todos con `token-exception` y su motivo: 4 de `DIALOG_SIZES` (API de `DialogContent`) y 15 con `calc()`, `min()`, `%`, `vw` o `ch`, que no tienen utilidad equivalente. Superan en 4 el tope de 15 de §7.3; ninguno se puede expresar con la escala sin cambiar el comportamiento.

Equivalencias de los `max-w` arbitrarios más frecuentes, todas con utilidades que Tailwind 4 ya trae (sin tokens nuevos):

| Valor actual | Usos | Utilidad | Nota |
| --- | ---: | --- | --- |
| `max-w-[28rem]` | 12 | `max-w-md` | Idéntico |
| `max-w-[720px]` | 11 | `max-w-reading` | Idéntico |
| `max-w-[18rem]` | 7 | `max-w-2xs` | Idéntico |
| `max-w-[16rem]` | 5 | `max-w-3xs` | Idéntico |
| `max-w-[400px]` | 4 | `max-w-100` | 25 rem |
| `max-w-[14rem]` | 4 | `max-w-56` | 14 rem |
| `max-w-[560px]`, `[24rem]`, `[26rem]` | 1 cada uno | `max-w-140`, `max-w-sm`, `max-w-104` | Idéntico |

Los equivalentes se verifican en el PR con una compilación y una captura por vista afectada; si alguna utilidad no existe en la versión instalada (4.3), se mantiene el valor arbitrario con un comentario.

Los diálogos conservan sus cinco anchos (`sm` 440, `md` 560, `lg` 720, `xl` 960 px). `max-w-[440px]` y `[960px]` no se tokenizan: son la API de `DialogContent` y cambian en un solo archivo.

**Pregunta abierta por resolución.** A 2560×1440 el contenido queda con 280 px de margen por lado (H-011). El tope de 1760 px protege la lectura de tablas con pocas columnas. Qué hacer con ese margen es la decisión D-07.

### 5.4 Radios

`--radius` vale 0,75 rem. La escala resultante es `sm` 8 px, `md` 10 px, `lg` 12 px, `xl` 16 px.

| Rol del elemento | Radio | Elementos |
| --- | --- | --- |
| Control | `rounded-md` | Button, Input, Select, Textarea, Tabs, Badge, trigger de menú, ítem activo del menú |
| Contenedor | `rounded-xl` | Card, tarjeta de tabla, `StatStrip`, `FormCard`, diálogos, paneles |
| Intermedio | `rounded-lg` | Barra de lote, ítem de lista de maestro-detalle, bloques anidados que deben diferenciarse de su contenedor |
| Interior pequeño | `rounded-sm` | Ítems de menú desplegable, enlaces con foco, chips de código |
| Círculo | `rounded-full` | Avatar, indicadores, píldoras |

Retirar `rounded` (11 usos, 4 px) y `rounded-none` (6) salvo celdas pegadas a un borde. **No se hace un reemplazo masivo de `rounded-lg`** (176 usos): no se sabe cuántos son contenedores y cuántos controles. El primer PR de la ola 2 clasifica los 176 por componente y corrige solo los que contradicen esta tabla. Un contenedor dentro de otro contenedor con el mismo radio se evalúa caso a caso (principio «contenedores dentro de contenedores» de la sección 4 del encargo).

### 5.5 Sombras y bordes

| Token | Uso | Valor propuesto |
| --- | --- | --- |
| `shadow-card` (existe) | Tarjetas, tablas, `StatStrip` | `0 1px 2px marino/6 %, 0 6px 20px -6px marino/10 %` |
| `shadow-pop` (nuevo) | Menús desplegables, `Select`, tooltips | `0 1px 2px marino/8 %, 0 4px 12px -2px marino/14 %`; oscuro: negro 30 % y 40 % |
| `shadow-modal` (nuevo) | Diálogos y paneles laterales | `0 1px 2px marino/10 %, 0 16px 40px -12px marino/28 %`; oscuro: negro 40 % y 55 % |

Se implementan como variables en `:root` y `.dark` más una utilidad `@utility`, igual que `shadow-card`. Sustituyen a 17 usos de `shadow`, `shadow-sm`, `shadow-md` y `shadow-lg`. Los valores son una propuesta visual a validar con capturas en los dos temas; no afectan contraste.

Bordes: `--border` (9 %) para separar tarjetas y filas; `--border-strong` o `--input` (≥ 3:1) para controles. No se añade un tercer grosor. Una tarjeta lleva sombra o borde marcado, no ambos (steering 25: «sin bordes rígidos»).

### 5.6 Capas (z-index)

Los 28 usos de `z-10` a `z-50` ya siguen un orden implícito: 10 cabecera fija de tabla, 20 barra de acciones del formulario, 30 barra superior, 40 menú fijo, 50 diálogos, menús y tooltips. Se **documenta** esa escala en este archivo y no se tokeniza: Tailwind no tiene espacio de nombres para z-index y envolver 28 usos en variables añadiría ruido sin reducir errores.

## 6. Alturas y densidad compacta para escritorio

### 6.1 Alturas por componente

| Componente | Altura | Origen | Táctil / móvil |
| --- | ---: | --- | --- |
| Button `sm`, `icon-sm` | 32 px | `h-8` | `pointer-coarse:min-h-10` |
| Button, Input, Select, Tabs, `FilterField` | 36 px | `h-9` | `pointer-coarse:min-h-10`; en móvil 44 px donde ya se aplica (`max-sm:h-11`) |
| Button `lg` | 40 px | `h-10` | |
| Textarea | mínimo 80 px | `min-h-20` | |
| Badge | 20 px | `h-5` | |
| Fila de tabla compacta / estándar / dos líneas | 32 / 40 / 52 px | `h-8`, `h-10`, `h-13` | Tarjetas bajo 768 px |
| Cabecera de tabla | 36 px | `h-9` | |
| Ítem de menú / cabecera de grupo | 32 / 28 px | `h-8`, `h-7` | `pointer-coarse:min-h-10` |
| Barra superior | 48 px | `h-12` | Barra móvil de 56 px |
| Cabecera de página | 56 px | una fila | |
| KPI (`StatTile`) | 64 px | | |
| Ítem de lista maestro-detalle | 52 px | | |
| Pie de diálogo | unos 56 px | `py-3` | |

Regla: **tres alturas de control en escritorio (32, 36, 40)**. El objetivo táctil de 44 px se aplica solo con `pointer-coarse:` o bajo `md`; no se usa `h-11` sin prefijo responsivo en escritorio. Las 9 líneas con `h-11` sin prefijo se revisan en la ola 3 (por ejemplo, `task-dialog.tsx` usa campos de 44 px y texto de 16 px dentro de un diálogo de escritorio: ¿intencional?).

`h-[52px]` en `ui/table.tsx` pasa a `h-13` (13 × 4 px).

### 6.2 Presupuesto vertical (cálculo de diseño)

Cálculo: ventana − barra 48 − relleno 16 − cabecera 56 − hueco 16 − filtros 36 − hueco 12 − cabecera de tabla 36 − paginación 49 − relleno 16 = espacio para filas.

| Resolución | Espacio para filas | Compacta (32) | Estándar (40) | Dos líneas (52) |
| --- | ---: | ---: | ---: | ---: |
| 1280×720 | 435 px | 13 | 10 | 8 |
| 1366×768 | 483 px | 15 | 12 | 9 |
| 1440×900 | 615 px | 19 | 15 | 11 |
| 1920×1080 | 795 px | 24 | 19 | 15 |
| 2560×1440 | 1155 px | 36 | 28 | 22 |

Son cálculos, no mediciones. Cada PR de tablas mide las filas visibles reales y las compara con esta tabla (criterio de aceptación en [10 §5](10-plan-de-implementacion.md)).

### 6.3 Densidad

- Escritorio es el caso principal: la densidad por defecto es la estándar (40 px) y la compacta (32 px) se reserva a tablas de una línea por celda.
- Se rechaza una preferencia global de densidad por usuario (sería una función nueva con persistencia).
- La densidad nunca baja el texto de 12 px ni el objetivo táctil de 24 px (WCAG 2.5.8); H-006 muestra 9 nodos de Mi trabajo por debajo de 24 px y es parte de la ola 1.

## 7. Cómo se centraliza con Tailwind y los componentes existentes

### 7.1 Principio

Una sola fuente por tipo de decisión, sin framework nuevo:

| Decisión | Dónde vive | Quién la usa |
| --- | --- | --- |
| Color, sombra, radio base, velo | Variables en `globals.css` (`:root` y `.dark`) más `@theme inline` | Utilidades de Tailwind en todo el código |
| Anchos de página | `@theme { --container-* }` | `PageLayout` y utilidades `max-w-*` |
| Alturas y variantes de control | `cva` en `ui/button.tsx`, `ui/input.tsx`, `ui/select.tsx`, `ui/badge.tsx` | Todas las vistas, sin clases de altura sueltas |
| Densidad de tabla | `Table density` + `data-density` | `DataTable` |
| Estructura de página | `PageLayout`, `PageHeader`, `Section`, `StatStrip` | Las 49 rutas |
| Estados | `EmptyState`, `ErrorState`, `Skeleton`, `InlineNotice` | Las vistas |

Regla de promoción: un componente local que otro archivo repite (`CodeCell`, `ProgressBar`, `ProgressCell`, `GroupHeading`, `RequirementRow`, `DueBadge`, `Avatar`, `Field`) se mueve a `components/` y se importa. Detalle en [05](05-estandares-componentes.md).

### 7.2 Cambio mínimo en `globals.css`

Solo se agregan variables; ninguna existente cambia de valor:

```css
:root {
  --overlay: oklch(0.2 0.053 261.9 / 45%);
  --shadow-pop: 0 1px 2px oklch(0.281 0.095 263.6 / 8%), 0 4px 12px -2px oklch(0.281 0.095 263.6 / 14%);
  --shadow-modal: 0 1px 2px oklch(0.281 0.095 263.6 / 10%), 0 16px 40px -12px oklch(0.281 0.095 263.6 / 28%);
}
.dark {
  --overlay: oklch(0 0 0 / 60%);
  --shadow-pop: 0 1px 2px oklch(0 0 0 / 30%), 0 4px 12px -2px oklch(0 0 0 / 40%);
  --shadow-modal: 0 1px 2px oklch(0 0 0 / 40%), 0 16px 40px -12px oklch(0 0 0 / 55%);
}
@theme {
  --container-reading: 45rem;
  --container-form: 60rem;
  --container-fluid: 110rem;
}
@theme inline { --color-overlay: var(--overlay); }
@utility shadow-pop   { box-shadow: var(--shadow-pop); }
@utility shadow-modal { box-shadow: var(--shadow-modal); }
```

### 7.3 Verificación automática sin dependencias nuevas

El script `herramientas/analisis-estatico.mjs` ya mide colores crudos, valores arbitrarios y escalas. Propuesta: moverlo a `scripts/check-tokens.mjs` con umbrales que no pueden subir:

| Regla | Umbral inicial (hoy) | Meta |
| --- | --- | --- |
| Clases de paleta cruda | 0 | 0 |
| `text-[10px]` y `text-[11px]` | 9 | 0 |
| `max-w-[...]` | 75 | ≤ 15 (los de `ui/dialog` y excepciones comentadas) |
| `shadow`, `shadow-sm`, `shadow-md`, `shadow-lg` | 17 | 0 |
| `bg-black`, `bg-white` directos | 3 | 0 |
| `<table>`/`ui/table` fuera de `DataTable` en vistas | 21 archivos | 0 vistas (ola 4) |

Se ejecuta como `npm run check:tokens` en la CI en modo aviso al principio y bloqueante al cerrar cada ola. Es un script de Node, igual que `check:encoding`. Requiere autorización por tocar CI y `package.json` (D-10).

### 7.4 Herramientas pedidas por el encargo y por qué no se recomiendan ahora

| Herramienta | Recomendación | Motivo |
| --- | --- | --- |
| Stylelint | No | El CSS propio es un archivo de 310 líneas; la deuda vive en clases de Tailwind, que Stylelint no revisa. `check:tokens` cubre la regla útil |
| Storybook | No por ahora | Varias dependencias nuevas con Next 16 y Tailwind 4. El catálogo se logra con las pruebas visuales de [10 §6](10-plan-de-implementacion.md) sobre pantallas reales |
| Knip en CI | Sí, como aviso, después de configurar entradas | 99 exports y 99 tipos sin uso con falsos positivos (e2e importa `lib/`) |

Todas requieren autorización (D-10).

## 8. Cuestionamiento de cada decisión visual (sección 20 del encargo)

Cada fila responde a las ocho preguntas agrupadas: ubicación y alineación; necesidad y comprensión; tamaño; consistencia; facilitación del trabajo y mejor alternativa.

| Decisión | Ubicación y alineación | Necesaria y comprensible | Tamaño | Consistente | Facilita el trabajo; alternativa descartada |
| --- | --- | --- | --- | --- | --- |
| Conservar paleta y tipografía | Ya están en una sola fuente (`globals.css`) | Sí: la identidad no se cuestiona sin autorización | n/a | 0 clases crudas en 341 archivos | La alternativa (rediseñar la marca) viola la restricción 18 |
| H1 de 20 px y cabecera de 56 px | Alineado a la izquierda del contenido, acciones a la derecha | Sí: una línea de descripción basta | Medido: 20 px y 56 px en todas las pantallas | Idéntico en 49 rutas | Un H1 de 24 px costaría 8 px por pantalla y no mejora la jerarquía |
| Subir 10/11 px a 12 px | Dentro de chips y menú | Sí: 12 px es el mínimo legible | +1 a 2 px | Cierra la única excepción de la escala | Mantener 11 px: se descarta, rompe H-031 |
| Escala de 3 alturas de control | Los controles de una barra comparten línea base | Sí | 32/36/40 | Una sola fuente en `cva` | 44 px en escritorio: se descarta, reduce filas visibles y la sección 4 del encargo pide evitar botones desproporcionados |
| Radio por rol | Los contenedores sobresalen de los controles | Sí: da jerarquía sin color | 10 y 16 px | Hoy 3 radios compiten | Un solo radio: se descarta, los botones de 36 px con 16 px de radio parecen píldoras |
| `shadow-pop` y `shadow-modal` | Los menús flotan por encima de las tarjetas | Sí: separan niveles | Sombra mayor solo a mayor elevación | Sustituye 17 sombras sueltas | Sin sombra y solo borde: se descarta, en oscuro el borde no basta para separar capas |
| Tokens `--container-*` | Los tres anchos están alineados a la izquierda (`form`, `reading`) o centrados (`fluid`) | Sí: los 75 `max-w` no tienen escala | 720/960/1760 | Reduce dispersión | Más anchos: se descarta, tres cubren los casos |
| `--overlay` | n/a | Sí: elimina un color directo | n/a | Mismo velo en diálogo y panel | Dejar `bg-black/40`: se descarta, no se adapta al tema |
| Densidad por componente y no global | n/a | Sí | 32/40/52 | Un atributo `data-density` | Preferencia por usuario: se pospone, es función nueva |
| Sin Storybook ni Stylelint | n/a | La utilidad no justifica el costo hoy | n/a | `check:tokens` hace el mismo control | Storybook: se reevalúa tras la ola 4 si hay más de un equipo tocando componentes |

## 9. Mejora incremental frente a rediseño

| Incremental (sin cambio de estructura de pantallas) | Exigiría rediseño |
| --- | --- |
| Tokens nuevos (`--overlay`, `shadow-pop`, `shadow-modal`, `--container-*`) | Paleta de series para gráficos (D-09) |
| 10/11 px a 12 px | Librería de gráficos o cronograma (Gantt) |
| Reemplazo de 75 `max-w` y 17 sombras | Preferencia global de densidad |
| Regla de radios y alturas aplicada por componente | Tema de alto contraste propio |
| Migración de 19 tablas a `DataTable` | Reagrupar el menú (D-06) |
| `check:tokens` en CI | Barra superior marino (opción C de `identidad-color-menu.md`) |

## 10. Qué requiere autorización

Ninguna pieza de este documento modifica identidad, validaciones, permisos ni contratos. Requieren autorización, por tocar CI o dependencias o por extender la identidad: D-09 (paleta de series), D-10 (`check:tokens`, Knip, regresión visual en CI) y D-07 (tope de ancho a 2560 px, cambio visible).
