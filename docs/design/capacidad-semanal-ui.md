# BL-087 · Capacidad semanal: especificación visual y de interacción (fase 1)

Solo especificación: no hay código de la app en este cambio. Diseña sobre el contrato funcional `docs/design/capacidad-semanal.md` (reglas, endpoints de la sección 7, estados, parámetros y caso de aceptación de la sección 9). No cambia ninguna regla de negocio: la utilización, el estado, el reparto por día, el atrasado y los datos faltantes los calcula `apps/api`; la web solo los presenta. Todo dato que el contrato no trae figura en la sección 16.

Alcance de la fase 1: pestañas de la pantalla Capacidad, matriz persona por semanas, detalle de celda, panel de alertas, «Mi semana», horarios por persona, plantilla por defecto y excepciones globales (festivos y medios días). Fuera de alcance: ausencias por persona (fase 2), impacto al autorizar un plan, borradores y notificaciones (fase 3), retiro de la disponibilidad mensual (fase 4). La vista mensual actual no cambia de comportamiento.

Ejemplo usado en todas las pantallas: el caso de la sección 9 del documento funcional. Julián Gómez (nombre ficticio) trabaja de lunes a jueves de 7:30 a 17:00 con 1 h de almuerzo (8,5 h) y el viernes de 7:30 a 16:30 (8 h): 42 h por semana. En la semana del 21 al 27 de diciembre de 2026 tiene planificadas 5 h el lunes, 7 h el martes, 12,5 h el miércoles y 10,5 h el jueves (35 h). Con el jueves 24 como medio día y el viernes 25 como festivo, su capacidad es 29,75 h: 118 %, `SOBRECARGA`, con 2 días sobre capacidad (miércoles y jueves). Sin festivos serían 35 h de 42 h, 83 %, `NORMAL`. Hoy ficticio: jueves 17 de diciembre de 2026 (la semana actual es la del 14 al 20 de diciembre).

## Archivos previstos

Nuevos, en `apps/web/src/app/activos/capacidad/`:

| Archivo | Contenido |
| --- | --- |
| `capacidad-vistas-nav.tsx` | Navegación entre vistas (Semanal, Mi semana, Horarios, Mensual). |
| `capacidad-semanal-view.tsx` | Vista «Semanal»: tira de indicadores, barra de herramientas, matriz y alertas. |
| `matriz-semanal.tsx`, `celda-semana.tsx` | Tabla persona por semanas y su celda. |
| `tarjetas-semanal.tsx` | Variante móvil de la matriz (tarjeta por persona). |
| `detalle-semana-sheet.tsx`, `detalle-semana.tsx` | Panel lateral y su contenido (días y tareas); `detalle-semana.tsx` también lo usa «Mi semana». |
| `alertas-capacidad.tsx` | Los tres bloques de alertas. |
| `mi-semana-view.tsx` | Vista «Mi semana». |
| `horarios-view.tsx` | Lista de horarios, plantilla por defecto y excepciones. |
| `horario-form-dialog.tsx`, `excepcion-form-dialog.tsx` | Diálogos de edición. |

Nuevos en `apps/web/src/lib/`: `capacity-weekly.ts` (funciones sobre el cliente tipado generado, sin tipos copiados a mano) y `capacity-format.ts` (solo presentación: etiqueta de semana, resumen del horario «Lun–Jue 7:30–17:00 · Vie 7:30–16:30», minutos a «HH:mm»).

Modificados (cambios aditivos y mínimos):

| Archivo | Cambio |
| --- | --- |
| `app/activos/capacidad/page.tsx` | Lee `searchParams.vista` y monta la vista que corresponde. Con `vista=mensual` monta `CapacidadView` sin cambios. |
| `app/activos/capacidad/capacidad-view.tsx` | Única adición: `<CapacidadVistasNav actual="mensual" />` justo después de `PageHeader`. Ninguna otra línea cambia. |
| `components/status-badge.tsx` | Nuevo `kind="capacityWeek"` con los cinco estados semanales (sección 4.3). |
| `components/data-card-list.tsx` | Nueva ranura opcional `body?: React.ReactNode` entre los badges y los metadatos (compatible hacia atrás). |
| `lib/navigation.ts` | Sin cambios: el ítem «Capacidad» (`/activos/capacidad`, `moduleKey: 'capacity'`, grupo Ejecución) sigue igual. |

## 1. Decisiones de diseño

| # | Decisión | Motivo |
| --- | --- | --- |
| 1 | Cuatro vistas dentro de la misma ruta, con navegación por enlaces: «Semanal» (por defecto para jefe y líder), «Mi semana» (por defecto para el integrante), «Horarios» (jefe y líder) y «Mensual». | Una sola entrada en el menú, sin duplicar rutas; cada vista tiene URL propia y el botón «Atrás» funciona. |
| 2 | El detalle de una celda es un panel lateral (`Sheet`, lado derecho), no un diálogo. | Muestra siete días y una lista de tareas de longitud variable. El panel deja ver la matriz detrás y permite pasar a la semana anterior o siguiente sin cerrarlo. En móvil ocupa toda la pantalla. |
| 3 | Las alertas van debajo de la matriz, con una tira de cuatro indicadores arriba que enlaza a cada bloque. | La matriz ocupa casi todo el ancho (persona, atrasado y seis semanas); una columna lateral no cabe a 1440 px. |
| 4 | La matriz es una cuadrícula accesible (`role="grid"`) con una sola parada de tabulación y navegación con flechas. | Con 23 personas y 6 semanas serían 138 paradas de tabulación. |
| 5 | Edición del horario: diálogo `lg` con siete filas, hora de entrada, hora de salida y almuerzo en minutos. | Entrada y salida son horas del reloj; el almuerzo es una duración, y los minutos evitan ambigüedad («60» frente a «1:00»). |
| 6 | La plantilla por defecto y las excepciones viven en la pestaña «Horarios», en secciones propias, solo editables por el jefe de área. | Es una gestión distinta a la de una persona y tiene otro permiso. El líder las ve en solo lectura porque las excepciones afectan su capacidad. |
| 7 | En móvil, la matriz se convierte en una tarjeta por persona con las semanas en lista, todas visibles. | Un estado oculto tras un «ver más» puede ocultar una sobrecarga. |
| 8 | Nunca solo color: cada estado lleva etiqueta e icono. | Marca GIBO y WCAG 1.4.1. |

## 2. Ubicación y navegación

### 2.1 Ruta y título

- Ruta: `/activos/capacidad`, sin ruta nueva. Parámetro `vista`: ausente = vista por defecto del rol; `semanal`, `mi-semana`, `horarios`, `mensual`.
- Jefe y líder: por defecto `semanal`. Integrante: por defecto `mi-semana`; si pide `semanal` u `horarios`, se reemplaza la URL por `mi-semana` (`router.replace`, sin entrada nueva en el historial).
- La vista mensual existente pasa a `?vista=mensual`. Quien tenga guardado `/activos/capacidad` verá la semanal (ver punto abierto 14). Los E2E actuales de la vista mensual deben navegar a `?vista=mensual`.
- Parámetro `semana=AAAA-MM-DD` (lunes) en las vistas semanal y «Mi semana». Si falta o no es lunes, se usa el lunes de la semana actual (`localWeekMondayInputValue`).
- `h1` único: «Capacidad» en todas las vistas (el menú ya dice «Capacidad»). Cambia la descripción:
  - Semanal: «Horas planificadas frente al horario de cada persona, semana a semana, dentro de tu alcance.»
  - Mi semana: «Tu horario frente a las tareas que te tocan esta semana.»
  - Horarios: «Horario de trabajo de cada persona, plantilla por defecto y festivos.»
  - Mensual: la actual, sin cambios («Disponibilidad y carga del equipo por mes, dentro de tu alcance.»).
- Pestaña del navegador: «Capacidad» (sin cambios).

### 2.2 Navegación entre vistas

`<nav aria-label="Vistas de capacidad">` con una lista de enlaces (`next/link`), no con `Tabs` de shadcn. Motivo: `Tabs` alterna paneles dentro de la misma página; aquí cada vista es una URL, se carga por separado y debe poder compartirse. La apariencia es la de pestañas: subrayado de 2 px en `border-primary` para la actual y `aria-current="page"`.

```
Capacidad
Horas planificadas frente al horario de cada persona, semana a semana, dentro de tu alcance.

  Semanal        Mi semana        Horarios        Mensual
  ==========
```

- Orden fijo: Semanal, Mi semana, Horarios, Mensual. El integrante ve «Mi semana» y «Mensual».
- Alto táctil de cada enlace: `min-h-11`. En < sm la lista se desplaza horizontalmente (`overflow-x-auto`, sin barra visible) y la pestaña actual se alinea al abrir (`scrollIntoView({ inline: 'nearest' })`).
- Foco: `focus-visible:outline-2 outline-offset-2 outline-ring`. Los enlaces no llevan icono.

### 2.3 Texto «¿Cómo se calcula?»

Mismo patrón que la vista mensual: `details` con `summary` «¿Cómo se calcula?», cerrado por defecto, en las vistas Semanal, Mi semana y Horarios. Contenido (los números entre llaves salen de los parámetros que entregue la API; ver punto abierto 3; si no llegan, el texto omite las cifras y dice «el umbral configurado»):

> **Capacidad**: las horas netas de trabajo de la persona cada día (hora de entrada, hora de salida y almuerzo), ajustadas por festivos y medios días, y por el porcentaje de dedicación configurado ({FACTOR_DEDICACION} %).
>
> **Planificado**: horas que faltan de las tareas de planes autorizados en solicitudes vivas (horas estimadas por lo que queda de avance), repartidas entre los días de trabajo de cada tarea según la capacidad de cada día. No cuentan borradores, planes en autorización, tareas terminadas ni solicitudes eliminadas, rechazadas, retiradas o cerradas.
>
> **Utilización** = planificado ÷ capacidad. **Holgura**: hasta {70} %. **Normal**: más de {70} % y menos de {90} %. **En el límite**: desde {90} % hasta 100 %. **Sobrecarga**: más de 100 %. **Sin capacidad**: hay horas planificadas pero la persona no trabaja esa semana.
>
> **Días sobre capacidad**: días en que lo planificado supera la capacidad de ese día. Una semana puede verse Normal y aun así concentrar la carga en uno o dos días.
>
> **Atrasado**: tareas sin terminar cuya fecha de fin es anterior a esta semana. No se suma a ninguna semana, para no distorsionar el futuro.

Las palabras en negrita usan `strong className="text-foreground"`. En «Mi semana» y «Horarios» se muestran solo los párrafos que aplican.

## 3. Vista «Semanal» (jefe y líder)

### 3.1 Estructura

1. `PageHeader` y navegación de vistas.
2. Tira de indicadores (`StatStrip`, 4 `StatTile`) con enlaces a los bloques de alertas.
3. Aviso de plantilla por defecto (si hay personas que la usan).
4. `Toolbar` con el selector de semana, el orden y el contador.
5. «¿Cómo se calcula?».
6. `Section` «Matriz de capacidad semanal».
7. `Section` «Alertas» (tres bloques).

Lo que destaca: la matriz y, dentro de ella, las celdas en sobrecarga o en el límite (borde izquierdo de 4 px más fondo tenue). La tira de indicadores resume lo que está más abajo.

### 3.2 Pantalla a 1440 px, claro (tres personas; las columnas de semana se acortan en el dibujo)

```
+------------------------------------------------------------------------------------------------------------------+
| Capacidad                                                                                                        |
| Horas planificadas frente al horario de cada persona, semana a semana, dentro de tu alcance.                     |
| Semanal    Mi semana    Horarios    Mensual                                                                      |
| ========                                                                                                         |
+------------------------+------------------------+------------------------+---------------------------------------+
| Sobrecarga             | En el límite           | Atrasado               | Datos faltantes                       |
| 2 personas             | 1 persona              | 2 personas · 18,5 h    | 4 tareas                              |
+------------------------+------------------------+------------------------+---------------------------------------+
| (i) 1 persona usa la plantilla por defecto: Ana Torres. Su capacidad es una estimación. [Ir a Horarios]           |
+------------------------------------------------------------------------------------------------------------------+
| [<] Semana del 14 al 20 de dic. de 2026 [>]  [Esta semana]   Ir a la semana del [2026-12-14]                     |
| Ordenar personas [Nombre (A-Z) v]                                      Mostrando 3 personas · 6 semanas desde... |
+------------------------------------------------------------------------------------------------------------------+
| > ¿Cómo se calcula?                                                                                              |
+------------------------------------------------------------------------------------------------------------------+
| Matriz de capacidad semanal                                                                                      |
+------------------+-------------+-------------+-------------+-------------+-------------+-------------+-----------+
| Persona          | Atrasado    | 14-20 dic   | 21-27 dic   | 28 dic-3 ene| 4-10 ene    | 11-17 ene   | 18-24 ene |
|                  |             | Esta semana |             |             |             |             |           |
+------------------+-------------+-------------+-------------+-------------+-------------+-------------+-----------+
| Julián Gómez     | (!) 6,5 h   | 73 %        |#118 %       | 59 %        |#95 %        | 29 %        | 0 %       |
|                  | 2 tareas    | [v] Normal  |#[X]Sobrecar.| [v] Holgura | [!] En lím. | [v] Holgura | [v] Holg. |
|                  |             | 30,5 / 42 h |#35 / 29,75 h| 20 / 34 h   |#40 / 42 h   | 12 / 42 h   | 0 / 42 h  |
|                  |             |             |#2 días sobre|             |#1 día sobre |             |           |
+------------------+-------------+-------------+-------------+-------------+-------------+-------------+-----------+
| Ana Torres       | Sin atrasos | 45 %        | 83 %        | 71 %        | 55 %        |#100 %       | 62 %      |
| [Plantilla por   |             | [v] Holgura | [v] Normal  | [v] Normal  | [v] Holgura |#[!] En lím. | [v] Holg. |
|  defecto]        |             | 19 / 42 h   | 24,7 / 29,75| 24 / 34 h  | 23 / 42 h   |#42 / 42 h   | 26 / 42 h |
+------------------+-------------+-------------+-------------+-------------+-------------+-------------+-----------+
| Camilo Ruiz      | (!) 12 h    |#107 %       |#94 %        | 82 %        | 76 %        | 38 %        | 0 %       |
|                  | 1 tarea     |#[X]Sobrecar.|#[!] En lím. | [v] Normal  | [v] Normal  | [v] Holgura | [v] Holg. |
|                  |             |#45 / 42 h   |#28 / 29,75 h| 28 / 34 h   | 32 / 42 h   | 16 / 42 h   | 0 / 42 h  |
|                  |             |#1 día sobre |             |             |             |             |           |
+------------------+-------------+-------------+-------------+-------------+-------------+-------------+-----------+
  Leyenda: [v] Holgura (hasta 70 %)  [v] Normal  [!] En el límite (90 a 100 %)  [X] Sobrecarga (más de 100 %)
  [-] Sin capacidad     # = celda con borde izquierdo marcado y fondo tenue (solo En el límite y Sobrecarga)

+------------------------------------------------------------------------------------------------------------------+
| Alertas                                                                              (ver sección 6)             |
+------------------------------------------------------------------------------------------------------------------+
```

Notas del dibujo: `[v]`, `[!]`, `[X]` y `[-]` representan los iconos de cada estado; en pantalla va siempre el texto completo («Holgura», «Normal», «En el límite», «Sobrecarga», «Sin capacidad»). «Esta semana» es una etiqueta de texto bajo el rango de fechas de la columna actual. Los valores cumplen utilización = planificado ÷ capacidad: 30,5/42 = 73 %; 35/29,75 = 118 %; 20/34 = 59 %; 40/42 = 95 %; 42/42 = 100 % (en el límite, porque «desde 90 hasta 100»).

### 3.3 Tira de indicadores

`StatStrip label="Resumen de capacidad"` con cuatro `StatTile` con `href` a los bloques de la sección 6 (`#alertas-sobrecarga`, `#alertas-sobrecarga`, `#alertas-atrasado`, `#alertas-datos-faltantes`):

| Tile | Valor | Pista | Tono |
| --- | --- | --- | --- |
| Sobrecarga | N personas cuyo peor estado en las próximas semanas es `SOBRECARGA` | «en las próximas {n} semanas» | `danger` si N > 0, si no `success` |
| En el límite | N personas cuyo peor estado es `EN_LIMITE` | «en las próximas {n} semanas» | `warning` si N > 0, si no `success` |
| Atrasado | N personas con atrasado | «{x} h en total» | `warning` si N > 0, si no `success` |
| Datos faltantes | N tareas | «sin responsable, fechas u horas» | `warning` si N > 0, si no `success` |

El conteo usa las próximas `SEMANAS_VISTA` semanas **desde la semana actual**, no desde la semana que muestre la matriz (así los indicadores no cambian al navegar). Si ninguno tiene datos: los cuatro en 0 y tono `success`. Para el líder, «Datos faltantes» se calcula con su alcance; el integrante no ve esta vista.

### 3.4 Selector de semana (`Toolbar`)

```
[<]  Semana del 14 al 20 de dic. de 2026  [>]   [Esta semana]   Ir a la semana del [14/12/2026]
```

- Botones «Semana anterior» y «Semana siguiente» (`Button variant="outline" size="icon"`, `aria-label` con ese texto, 44 px en táctil). Mueven la semana inicial de una en una.
- Entre ambos, el texto de la semana inicial. «Esta semana» (`variant="outline"`) vuelve a la semana actual y se deshabilita (`disabled`) si ya se está en ella.
- «Ir a la semana del» es un `Input type="date"`. Al elegir una fecha cualquiera, la matriz se coloca en el lunes de esa semana y el texto de ayuda lo dice: «Se muestra la semana que empieza el lunes {fecha}.» (`aria-live` solo si la fecha elegida no era lunes).
- Cambiar la semana actualiza `?semana=` y recarga solo la matriz. Rango permitido: sin límite en la interfaz; si la API devuelve 400, `ErrorState` con el mensaje del servidor.
- «Ordenar personas»: `Select` con «Nombre (A–Z)» (por defecto) y «Mayor utilización primero» (ordena por la mayor utilización de la persona dentro del rango visible; empates por nombre). Se aplica en cliente a lo recibido y es el único orden de la matriz y de las tarjetas móviles.
- Contador (`end`, `role="status"`): «Mostrando {n} personas · {m} semanas desde el {fecha}». Con una persona: «Mostrando 1 persona · …».

### 3.5 Aviso de plantilla por defecto

`InlineNotice tone="info"` bajo la tira (no vuelve a aparecer si no hay personas con plantilla):

- Una persona: «Ana Torres usa la plantilla por defecto. Su capacidad es una estimación hasta que se le defina un horario propio.»
- Varias: «{n} personas usan la plantilla por defecto: {lista}. Su capacidad es una estimación hasta que se les defina un horario propio.» (lista de hasta 3 nombres y «y {k} más»).
- Acción: botón «Ir a Horarios» (enlace a `?vista=horarios`). Solo jefe y líder, que son quienes ven esta vista.

Además, cada fila de esas personas lleva `Badge variant="outline"` «Plantilla por defecto» con icono `CalendarClock` y tooltip «Esta persona no tiene horario propio. Se usa la plantilla por defecto ({total} h por semana).».

## 4. Matriz persona por semanas (escritorio, desde `md`)

### 4.1 Anatomía

`Table` del sistema con `scrollLabel="Matriz de capacidad semanal"`, dentro de `DataView` (misma tarjeta flotante que las demás tablas). Una fila por persona, una columna por semana de las que devuelve la API (`SEMANAS_VISTA`, 6 por defecto; la web no fija el número).

| Columna | Contenido | Ancho |
| --- | --- | --- |
| Persona (`th scope="row"`, fija a la izquierda con `sticky left-0 z-10 bg-card`) | Nombre en `font-medium`; bajo el nombre, `Badge outline` «Plantilla por defecto» si aplica; «(tú)» en texto si es la propia persona. | `min-w-44` |
| Atrasado | Con atrasado: icono `AlarmClock`, «{h} h» y «{n} tareas» en dos líneas, `text-warning`. Sin atrasado: «Sin atrasos» en `text-muted-foreground`. | `min-w-28` |
| Una por semana (`th scope="col"`) | Rango «14–20 dic»; en la actual, bajo el rango, «Esta semana» (texto, `text-meta`) y `aria-current="date"`. | `min-w-36` |

Con 6 semanas el ancho útil es 176 + 112 + 6 × 144 = 1152 px. Si el contenedor es menor, la tabla se desplaza horizontalmente; la columna Persona queda fija. La columna de la semana actual lleva un filete superior `border-t-2 border-primary` y fondo `bg-primary-subtle/40` en la cabecera.

### 4.2 Celda de semana

Cada celda es un `button` que abre el detalle (`aria-haspopup="dialog"`). Altura mínima `min-h-[5.5rem]` para que todas las filas queden alineadas. Contenido, de arriba abajo:

1. **Utilización**: «118 %», `text-sm font-semibold tabular-nums`. Un decimal solo si el número entero contradice el estado (por ejemplo 100,4 % de utilización en `SOBRECARGA` se escribe «100,4 %», no «100 %»). El estado lo manda la API y la web nunca lo recalcula.
2. **Estado**: `StatusBadge kind="capacityWeek"` (etiqueta e icono).
3. **Horas**: «35 h de 29,75 h» (planificado de capacidad), `text-meta tabular-nums`, hasta dos decimales y con coma decimal.
4. **Días sobre capacidad**: «2 días sobre capacidad» (`text-meta`, icono `CalendarRange` de 14 px). Se omite la línea si es 0; el espacio se conserva. Con 1: «1 día sobre capacidad».

Interacción: hover `bg-muted/50`; foco visible con `outline-2 outline-offset-[-2px] outline-ring` (hacia dentro para que el contenedor con scroll no lo recorte); celda activa mientras el panel está abierto: `bg-primary-subtle`. En táctil el área completa de la celda es el objetivo (≥ 44 px de alto).

### 4.3 Estados visuales

| Estado de la API | Etiqueta | Icono (lucide) | Tono del badge | Celda |
| --- | --- | --- | --- | --- |
| `HOLGURA` | Holgura | `ArrowDownRight` | `info` | Sin énfasis |
| `NORMAL` | Normal | `CircleCheck` | `success` | Sin énfasis |
| `EN_LIMITE` | En el límite | `TriangleAlert` | `warning` | `border-l-4 border-l-warning bg-warning-subtle/50` |
| `SOBRECARGA` | Sobrecarga | `OctagonAlert` | `danger` | `border-l-4 border-l-danger bg-danger-subtle/50` |
| `SIN_CAPACIDAD` | Sin capacidad | `Ban` | `neutral` | `border-l-4 border-l-neutral bg-neutral-subtle/50` |

Variantes de la celda (dibujo):

```
Holgura          Normal           En el límite      Sobrecarga          Sin capacidad     Sin jornada
 29 %             73 %           |95 %              |118 %              |—                 —
 [v] Holgura      [v] Normal     |[!] En el límite  |[X] Sobrecarga     |[-] Sin capacidad  Sin jornada
 12 h de 42 h     30,5 h de 42 h |40 h de 42 h      |35 h de 29,75 h    |8 h de 0 h
                                 |1 día sobre cap.  |2 días sobre cap.  |
```

- «Sin capacidad» (hay planificado y la capacidad es 0): utilización «—» y las horas «8 h de 0 h».
- «Sin jornada»: capacidad 0 y planificado 0 (sin estado de la API; ver punto abierto 2): «—» y el texto «Sin jornada» en `text-muted-foreground`, sin badge ni énfasis.
- La semana con festivo o medio día lleva el icono `CalendarOff` de 14 px junto a las horas y el tooltip «Incluye festivos o medios días: {motivos}.» solo si el detalle de la semana lo informa (punto abierto 4).

### 4.4 Resumen para lectores de pantalla (cada celda)

Contenido interno del botón: `<span class="sr-only">Julián Gómez, semana del 21 al 27 de diciembre. </span>`, la utilización, la etiqueta del estado, y las horas con expansión oculta/visible:

```
<span aria-hidden="true">35 h de 29,75 h</span>
<span class="sr-only">35 horas planificadas de 29,75 horas de capacidad</span>
```

Lectura resultante: «Julián Gómez, semana del 21 al 27 de diciembre. 118 %, Sobrecarga, 35 horas planificadas de 29,75 horas de capacidad, 2 días sobre capacidad.» (ver sección 11).

### 4.5 Leyenda

Bajo la tabla, `ul` horizontal con los cinco badges y su rango («Holgura: hasta 70 %», etc.; sin cifras si la API no entrega los umbrales). Texto `text-meta text-muted-foreground`.

## 5. Detalle de la celda (panel lateral)

### 5.1 Contenedor

`Sheet` con `SheetContent side="right"` y `className="w-full gap-0 p-0 sm:max-w-[560px]"`. Modal (el comportamiento de Radix): atrapa el foco, cierra con `Escape` o con el botón «Cerrar», devuelve el foco a la celda de origen. Si la semana mostrada ya no está en la matriz (porque se navegó con las flechas del panel), el foco vuelve al encabezado de la sección «Matriz de capacidad semanal».

### 5.2 Pantalla a 1440 px

```
+-------------------------------------------------------------+
| Detalle de la semana                                   [X]  |
| Julián Gómez                                                |
| Semana del 21 al 27 de diciembre de 2026                    |
| [<] Semana anterior                  Semana siguiente [>]   |
|-------------------------------------------------------------|
| 118 %   [X] Sobrecarga                                      |
| 35 h planificadas de 29,75 h de capacidad                   |
| 2 días sobre capacidad                                      |
|-------------------------------------------------------------|
| Días de la semana                                           |
| Día          Capacidad  Planificado  Estado                 |
| Lun 21 dic   8,5 h      5 h         Dentro de la capacidad  |
| Mar 22 dic   8,5 h      7 h         Dentro de la capacidad  |
| Mié 23 dic   8,5 h      12,5 h      [!] Sobre capacidad     |
|                                       +4 h                  |
| Jue 24 dic   4,25 h     10,5 h      [!] Sobre capacidad     |
|                                       +6,25 h · Medio día   |
| Vie 25 dic   0 h        0 h         Festivo · Navidad       |
| Sáb 26 dic   —          0 h         No laborable            |
| Dom 27 dic   —          0 h         No laborable            |
| Total        29,75 h    35 h                                |
|-------------------------------------------------------------|
| Tareas de la semana (5)                                     |
| PRY-0008  Tablero de ventas                        32,5 h   |
|   T03 Levantar requerimientos de reportes          12 h     |
|       21–23 dic · Avance 0 % · [En curso]                   |
|   T04 Diseñar modelo de datos                      10 h     |
|       22–24 dic · Avance 25 % · [En curso]                  |
|   T05 Construir tablero de ventas                  8,5 h    |
|       23–24 dic · Avance 0 % · [Pendiente]                  |
|   T06 Validar con usuarios                         3 h      |
|       24 dic · Avance 0 % · [Pendiente]                     |
| PRY-0008  (misma solicitud; ver nota)                       |
|   T07 Documentar entregable        [Fuera de horario] 1,5 h |
|       20 dic (domingo) · Avance 0 % · [Pendiente]           |
|-------------------------------------------------------------|
| Total de la semana                                  35 h    |
| (igual al planificado de la celda)                          |
+-------------------------------------------------------------+
```

Nota del ejemplo: todas las tareas pertenecen a la solicitud PRY-0008 (la suma de las cinco es 35 h: 12 + 10 + 8,5 + 3 + 1,5). El dibujo repite el encabezado de la solicitud solo para ilustrar la agrupación; en pantalla hay un único grupo «PRY-0008» con subtotal 35 h. T07 tiene fecha de inicio y fin el domingo 20 y sus horas caen el lunes 21, que es el primer día con capacidad (regla de «fuera de horario» de la sección 6 del contrato).

### 5.3 Secciones del panel

**Cabecera** (`SheetHeader`, fija al desplazar): título «Detalle de la semana» (`SheetTitle`), persona, rango de la semana en fecha larga, botones «Semana anterior» y «Semana siguiente» (`variant="outline"`, `min-h-11`). Al cambiar de semana, el contenido se vuelve a pedir (`/capacity/weekly/detail`), el título del panel no cambia y un `span role="status" className="sr-only"` anuncia «Semana del 28 de diciembre al 3 de enero: 59 %, Holgura.». El foco permanece en el botón pulsado.

**Resumen**: utilización, `StatusBadge`, «{planificado} h planificadas de {capacidad} h de capacidad» y los días sobre capacidad. Los números son los de la celda (misma respuesta de la API).

**Días de la semana** (tabla de 7 filas, `Table` compacta; en < sm tarjetas de dos líneas):

| Columna | Contenido |
| --- | --- |
| Día | «Lun 21 dic» (`formatDateOnlyWithWeekday` corto). |
| Capacidad | Horas netas del día tras excepciones y factor; «—» si el día no es laborable. |
| Planificado | Horas planificadas ese día. |
| Estado | Un texto, nunca solo color: «Dentro de la capacidad»; «Sobre capacidad» con icono `TriangleAlert` y «+4 h» (diferencia, `tabular-nums`); «Medio día» (`Badge outline`, icono `CalendarClock`, cuando una excepción deja el trabajo en un porcentaje entre 1 y 99); «Festivo · {motivo}» (icono `CalendarOff`, cuando el porcentaje es 0 en un día que el horario marca como laborable); «No laborable» (el horario no trabaja ese día). |

Un día puede combinar «Medio día» y «Sobre capacidad» (jueves 24). Fila de total: capacidad y planificado de la semana (iguales a los de la celda). Una barra `UtilizationBar` de día no se usa: con 247 % en un día (10,5 h sobre 4,25 h) la barra recortada a 100 % no informa; el número y el texto sí.

**Tareas de la semana**: lista agrupada por solicitud. Encabezado de grupo: `IdChip` de la solicitud (completo, `PRY-0008`), título de la solicitud y subtotal de horas. Cada tarea:

| Elemento | Detalle |
| --- | --- |
| Código | `IdChip variant="short"` («T03», el proyecto ya está a la vista en el encabezado del grupo; al copiar queda `PRY-0008-T03`). |
| Título | `text-sm font-medium`, hasta 2 líneas con `title=` del texto completo. |
| Horas en la semana | A la derecha, «12 h», `font-semibold tabular-nums`. Es la cifra que suma. |
| Línea secundaria | Fechas «21–23 dic» (sin fecha de inicio: «hasta el 24 dic»; sin fecha de fin no entra porque se reportaría como dato faltante), «Avance 25 %» y `StatusBadge kind="task"`. |
| Marca «Fuera de horario» | `Badge variant="warning"` con icono `Clock`, junto al título. Tooltip: «Las fechas de esta tarea caen en días sin trabajo. Sus horas se cargaron en el primer día laborable siguiente.». |
| Enlace | El título es un enlace (`text-link`) a `/seguimiento/plan?requestId={id}&phaseId={id}` («Abrir en Planificación»). |

Orden dentro del grupo: más horas en la semana primero; empates por código. Orden de los grupos: más horas primero. Fila final «Total de la semana» con la suma de las horas de las tareas, que debe ser igual al planificado de la celda (la API garantiza la igualdad; la web muestra el valor `planificado` de la respuesta, no recalcula). El texto bajo el total: «Es igual al planificado de la celda.».

Sin tareas: `EmptyState size="inline"` icono `CalendarCheck`, «No hay tareas planificadas esta semana.», descripción «Las horas de esta persona quedan libres.».

**Acciones del panel** (pie, solo jefe y líder en su alcance): botón «Editar horario de {nombre}» (`variant="outline"`), que abre el diálogo de la sección 8.2 sin cerrar el panel (al guardar se recarga el detalle y la matriz). El integrante no ve este botón.

### 5.4 Estados del panel

Cargando: esqueleto de cabecera (3 `Skeleton`), 7 filas de días y 4 filas de tareas, `aria-busy="true"`. Error: `ErrorState size="compact"` con «Reintentar». Sin datos de tareas: ver arriba. Los 403 (persona fuera de alcance) muestran «No tienes acceso al detalle de esta persona.» sin reintento.

## 6. Panel de alertas

Sección «Alertas» (`Section title="Alertas"`) bajo la matriz, con tres bloques (`Section headingLevel={3}`) que son el destino de los enlaces de la tira: `id="alertas-sobrecarga"`, `id="alertas-atrasado"`, `id="alertas-datos-faltantes"`. En ≥ xl, «Personas por atender» y «Atrasado por persona» van en dos columnas y «Tareas con datos faltantes» ocupa el ancho completo debajo.

### 6.1 Pantalla a 1440 px

```
+------------------------------------------------------------------------------------------------------------------+
| Alertas                                                                                                          |
+----------------------------------------------------+-------------------------------------------------------------+
| Personas por atender  (5)                          | Atrasado por persona  (2)                                   |
| Próximas 6 semanas, desde esta semana.             | Tareas sin terminar con fecha fin anterior a esta semana.   |
|                                                    |                                                             |
| [X] Sobrecarga                                     | Camilo Ruiz                       12 h · 1 tarea            |
|   Camilo Ruiz · 14–20 dic (esta semana)            | Julián Gómez                      6,5 h · 2 tareas          |
|     107 % · 45 h de 42 h             [Ver detalle] |                                                             |
|   Julián Gómez · 21–27 dic                         | Total: 18,5 h en 3 tareas                                   |
|     118 % · 35 h de 29,75 h          [Ver detalle] |                                                             |
| [!] En el límite                                   |                                                             |
|   Camilo Ruiz · 21–27 dic                          |                                                             |
|     94 % · 28 h de 29,75 h           [Ver detalle] |                                                             |
|   Julián Gómez · 4–10 ene                          |                                                             |
|     95 % · 40 h de 42 h              [Ver detalle] |                                                             |
|   Ana Torres · 11–17 ene                           |                                                             |
|     100 % · 42 h de 42 h             [Ver detalle] |                                                             |
+----------------------------------------------------+-------------------------------------------------------------+
| Tareas con datos faltantes  (4)                                                                                  |
| Estas tareas no pesan en la capacidad hasta que se completen.                                                    |
|                                                                                                                  |
| Tarea            Título                          Solicitud   Motivo                          Acción          |
| PRY-0042-T07     Preparar migración de datos     PRY-0042    [!] Sin responsable              Abrir en Plan.  |
| PRY-0042-T09     Capacitación a usuarios         PRY-0042    [!] Sin fechas                   Abrir en Plan.  |
| PRY-0051-T03     Prueba de carga                 PRY-0051    [!] Sin horas estimadas          Abrir en Plan.  |
| PRY-0051-T04     Documentar API                  PRY-0051    [!] Sin responsable [!] Sin fechas  Abrir en Plan. |
+------------------------------------------------------------------------------------------------------------------+
```

### 6.2 Personas por atender

- Contenido: una línea por persona y semana cuyo estado es `SOBRECARGA` o `EN_LIMITE` dentro de las próximas `SEMANAS_VISTA` semanas desde la semana actual. Los estados vienen de la API; la web no aplica umbrales.
- Orden: primero todas las `SOBRECARGA`, luego las `EN_LIMITE`; dentro de cada grupo, por semana más cercana, luego por mayor utilización, luego por nombre.
- Cada línea: persona, rango de la semana (la actual con «(esta semana)»), utilización y horas, y el botón «Ver detalle» (`variant="ghost"`, `min-h-11` en táctil) que abre el panel de la sección 5. `aria-label` del botón: «Ver detalle de Julián Gómez, semana del 21 al 27 de diciembre».
- Tope: 8 líneas visibles y «Ver las {n} restantes» (`aria-expanded`). Contador del encabezado: «Personas por atender ({n})».
- Vacío (con los otros bloques con datos): `EmptyState size="inline"` icono `CircleCheck`, «Nadie supera su capacidad en las próximas 6 semanas.».
- Error propio: `ErrorState size="compact"` con «Reintentar»; un error en un bloque no tumba los demás.

### 6.3 Tareas con datos faltantes

- Fuente: `GET /capacity/data-gaps` (jefe y líder). Una fila por tarea; el motivo es uno o varios `Badge variant="warning"` con icono `TriangleAlert`: «Sin responsable», «Sin fechas», «Sin horas estimadas».
- Orden: primero las que tienen «Sin responsable», luego «Sin fechas», luego «Sin horas estimadas»; empates por código de tarea. Paginación con `DataTablePagination` de 10 filas.
- Código de la tarea con `IdChip` completo (la lista mezcla solicitudes) y código de la solicitud con `IdChip` completo.
- Acción: enlace «Abrir en Planificación» (`text-link`, icono `ExternalLink` de 14 px; `aria-label` «Abrir {código} en Planificación») a `/seguimiento/plan?requestId={id}&phaseId={id}`. Se abre en la misma pestaña.
- Mensaje bajo el título: «Estas tareas no pesan en la capacidad hasta que se completen.».
- Vacío: `EmptyState size="inline"`, «Todas las tareas tienen responsable, fechas y horas.».
- Sin permiso (integrante): el bloque no se monta.
- Móvil: `DataCardList` con título = título de la tarea, `code` = los dos `IdChip`, `badges` = los motivos y `footer` = el enlace «Abrir en Planificación» como botón `variant="outline"` de 44 px.

### 6.4 Atrasado por persona

- Una línea por persona con atrasado, ordenadas por horas de mayor a menor: «Camilo Ruiz · 12 h · 1 tarea». Pie con el total: «Total: 18,5 h en 3 tareas».
- Sin enlace por tarea en la fase 1 (la API no entrega la lista; punto abierto 5). Cada línea lleva icono `AlarmClock` y la palabra «atrasado» en el texto accesible.
- Vacío: «Nadie tiene tareas atrasadas.».

### 6.5 Estado «todo en orden»

Si no hay personas por atender, ni atrasado, ni datos faltantes, los tres bloques se reemplazan por un único aviso:

`InlineNotice tone="success" role="status" title="Todo en orden"`: «Nadie supera su capacidad en las próximas 6 semanas, no hay tareas atrasadas y todas las tareas tienen responsable, fechas y horas.»

Si hay holgura generalizada no se añade ningún mensaje extra.

## 7. Vista «Mi semana» (todos los roles)

Misma pantalla para jefe, líder e integrante, sin matriz. Usa `GET /capacity/weekly?userId={yo}&weeks=1` y `/capacity/weekly/detail`. El integrante solo recibe su propia información; para jefe y líder muestra la suya.

### 7.1 Pantalla a 1440 px

```
+------------------------------------------------------------------------------------------------------------------+
| Capacidad                                                                                                        |
| Tu horario frente a las tareas que te tocan esta semana.                                                         |
| Mi semana    Mensual                                                                                              |
| =========                                                                                                        |
+------------------------------------------------------------------------------------------------------------------+
| [<] Semana del 21 al 27 de dic. de 2026 [>]  [Esta semana]   Ir a la semana del [21/12/2026]                     |
+------------------------------------------------------------------------------------------------------------------+
| (!) Tienes 6,5 h atrasadas en 2 tareas, anteriores a esta semana.                                                |
+------------------------------------------------------------------------------------------------------------------+
| Tu semana                                                                                                        |
| 118 %   [X] Sobrecarga                                                                                           |
| 35 h planificadas de 29,75 h de capacidad · 2 días sobre capacidad                                               |
| Tu horario: lunes a jueves de 7:30 a 17:00, viernes de 7:30 a 16:30 · 42 h por semana · rige desde el 1 de oct.  |
+------------------------------------------------------------------------------------------------------------------+
| Días de la semana                                                                                                |
| [Lun 21: 5 h de 8,5 h] [Mar 22: 7 h de 8,5 h] [Mié 23: 12,5 h de 8,5 h !] [Jue 24: 10,5 h de 4,25 h !] ...       |
|   (tabla de la sección 5.3)                                                                                      |
+------------------------------------------------------------------------------------------------------------------+
| Tareas de la semana (5)                                                                                          |
|   (lista de la sección 5.3)                                                                                      |
+------------------------------------------------------------------------------------------------------------------+
```

- El contenido de «Días» y «Tareas» es el mismo componente `DetalleSemana` del panel, montado en línea dentro de `Section`. No hay panel ni botón «Ver detalle».
- «Tu horario»: línea de solo lectura con el resumen del horario vigente (`formatScheduleSummary`), las horas por semana y «rige desde el {fecha}». Si usa la plantilla: «Usas la plantilla por defecto: lunes a jueves de 7:30 a 17:00, viernes de 7:30 a 16:30 · 42 h por semana. Pide a tu jefe o líder que defina un horario propio si es distinto.» Jefe y líder ven además el botón «Editar mi horario» (diálogo de la sección 8.2).
- Atrasado propio: `InlineNotice tone="warning"` (sin alarma): «Tienes {h} h atrasadas en {n} tareas, anteriores a esta semana. No se suman a ninguna semana.». Si no hay: no se muestra aviso.
- Semana sin tareas: `EmptyState` con icono `CalendarCheck`, «No tienes tareas planificadas esta semana.», descripción «Tu semana está libre.».
- Persona sin responsable asignado en ningún plan (nunca tuvo tareas): el mismo vacío.
- Jefe o líder sin horario propio: «Mi semana» usa la plantilla y lo dice con el aviso informativo anterior.

## 8. Horarios

Vista `?vista=horarios`, solo jefe y líder. Contiene la lista de horarios, la plantilla por defecto y las excepciones. El integrante que llega por URL se redirige a «Mi semana».

### 8.1 Estructura y pantalla

```
+------------------------------------------------------------------------------------------------------------------+
| Capacidad                                                                                                        |
| Horario de trabajo de cada persona, plantilla por defecto y festivos.                                            |
| Semanal    Mi semana    Horarios    Mensual                                                                      |
|                          ========                                                                                |
+------------------------------------------------------------------------------------------------------------------+
| > ¿Cómo se calcula?                                                                                              |
+------------------------------------------------------------------------------------------------------------------+
| Horarios del equipo (3)                                                                                          |
| Persona         Horario                                          Horas/semana  Rige desde    Origen       Acción |
| Julián Gómez    Lun–Jue 7:30–17:00 · Vie 7:30–16:30              42 h          1 oct. 2026   Propio       [Editar horario] |
| Ana Torres      Lun–Jue 7:30–17:00 · Vie 7:30–16:30              42 h          —            [Plantilla por defecto] [Editar horario] |
| Camilo Ruiz     Lun–Vie 8:00–17:00                               40 h          12 nov. 2026  Propio       [Editar horario] |
+------------------------------------------------------------------------------------------------------------------+
| Plantilla por defecto                                         (solo el jefe de área puede editarla)              |
| Se aplica a quien no tiene horario propio.                                                                       |
| Lun–Jue 7:30–17:00 con 1 h de almuerzo · Vie 7:30–16:30 con 1 h de almuerzo · 42 h por semana · rige desde 1 ene |
|                                                                                       [Editar plantilla]         |
+------------------------------------------------------------------------------------------------------------------+
| Festivos y medios días                                                          Año [2026 v]   [Nueva excepción]  |
| Afectan a todas las personas.                                                                                    |
| Desde         Hasta         Trabajo           Motivo                                      Acciones               |
| 24 dic. 2026  24 dic. 2026  Medio día (50 %)  Nochebuena                                  [Editar] [Eliminar]    |
| 25 dic. 2026  25 dic. 2026  Festivo (0 %)     Navidad                                     [Editar] [Eliminar]    |
+------------------------------------------------------------------------------------------------------------------+
```

- «Horarios del equipo»: `Table` + `DataCardList` en móvil. Una fila por persona del alcance (el líder, solo su alcance). Columnas: Persona, Horario (resumen de una línea, `title=` con el detalle por día y almuerzo), Horas por semana (total semanal), Rige desde («—» si usa la plantilla), Origen (`Badge outline` «Propio» o «Plantilla por defecto»), acción «Editar horario» (`Button variant="outline" size="sm"`, `aria-label` «Editar horario de {nombre}»). Ordenable por Persona y Horas por semana (`SortableTableHead`).
- «Plantilla por defecto»: `Section` con una línea de resumen y botón «Editar plantilla», visible solo si el rol es jefe. El líder ve el resumen y la nota «Solo el jefe de área puede cambiar la plantilla.» sin botón.
- «Festivos y medios días»: `Section` con filtro «Año» (`Select`, año anterior, actual y siguiente; por defecto el actual), botón «Nueva excepción» (solo jefe) y tabla. El líder ve la tabla sin acciones y con la nota «Solo el jefe de área puede cambiar los festivos.».
- La columna «Trabajo» muestra «Festivo (0 %)» si el porcentaje es 0, «Medio día (50 %)» si es 50 y «{n} % trabajado» en otro caso. Las fechas de un solo día se repiten en «Desde» y «Hasta».
- Eliminar: `ConfirmDialog` «¿Eliminar la excepción «Navidad»?», descripción «Las semanas que incluyan esas fechas volverán a calcularse con la capacidad completa.», botón destructivo «Eliminar excepción». Tras eliminar, el foco pasa a la fila vecina o al título de la sección (patrón existente de la vista mensual).

### 8.2 Diálogo «Editar horario» (por persona)

`Dialog size="lg"` (720 px). Título «Editar horario de {nombre}»; descripción «Define la hora de entrada, la de salida y el almuerzo de cada día. Lo que dejes sin marcar se cuenta como día sin trabajo.».

```
+--------------------------------------------------------------------------------+
| Editar horario de Julián Gómez                                            [X]  |
| Define la hora de entrada, la de salida y el almuerzo de cada día. Lo que      |
| dejes sin marcar se cuenta como día sin trabajo.                               |
|                                                                                |
| Vigente desde *   [28/12/2026]                                                 |
| Rige desde esa fecha. Los días anteriores conservan el horario previo.         |
|                                                                                |
| Tipo de horario                                                                |
| (•) Horario propio     ( ) Usar la plantilla por defecto (42 h por semana)      |
|                                                                                |
| Día        Trabaja   Entrada   Salida    Almuerzo (min)   Horas netas          |
| Lunes      [x]       [07:30]   [17:00]   [60]             8,5 h                |
| Martes     [x]       [07:30]   [17:00]   [60]             8,5 h                |
| Miércoles  [x]       [07:30]   [17:00]   [60]             8,5 h                |
| Jueves     [x]       [07:30]   [17:00]   [60]             8,5 h                |
| Viernes    [x]       [07:30]   [16:30]   [60]             8 h                  |
| Sábado     [ ]       —         —         —                No trabaja           |
| Domingo    [ ]       —         —         —                No trabaja           |
|                                                                                |
| [Copiar el lunes a los demás días de trabajo]                                  |
|                                                                                |
| Total semanal: 42 h                                                            |
|                                                                                |
|                                        [Cancelar]   [Guardar horario]          |
+--------------------------------------------------------------------------------+
```

Reglas de interacción:

- **Total en vivo**: bajo la tabla, `p role="status" aria-live="polite" aria-atomic="true"` con «Total semanal: 42 h». Cada fila muestra «Horas netas» = (salida − entrada − almuerzo) con coma decimal (8,5 h; 8 h; 4,25 h). Los totales solo se calculan con filas válidas; una fila inválida muestra «—» y el total dice «Total semanal: 33,5 h (hay días con errores)». Es un cálculo de presentación del mismo número que valida la API al guardar.
- **Casilla «Trabaja»** (`Checkbox` con `Label` visible «Trabaja el lunes» oculto visualmente como texto del día; la etiqueta visible es el nombre del día). Al desmarcar, las tres entradas se deshabilitan, se vacían visualmente («—») y el día se envía sin fila. Al volver a marcar, se restauran los últimos valores de la fila o, si nunca los tuvo, los del lunes (o 7:30, 17:00 y 60 si el lunes tampoco trabaja).
- **Entrada y salida**: `Input type="time"` (`step="300"`, 5 minutos). **Almuerzo**: `Input type="number"` `inputMode="numeric"` `min="0"` `step="5"` en minutos, con el sufijo visible «min» y la ayuda de la columna «60 min = 1 hora».
- **Copiar el lunes**: copia entrada, salida y almuerzo del lunes a todos los días marcados «Trabaja» (no cambia cuáles trabajan). Si el lunes no trabaja o tiene errores, el botón se deshabilita y su `aria-describedby` explica «Completa primero el lunes.».
- **Vigente desde**: `Input type="date"`, obligatorio. Valor inicial: el lunes de la próxima semana. Ayuda: «Rige desde esa fecha. Los días anteriores conservan el horario previo.». Si la fecha es anterior al lunes de la semana actual: `InlineNotice tone="warning"` «Esta fecha es anterior a esta semana y cambiaría la capacidad de semanas pasadas.» (no bloquea; ver punto abierto 9). Si la fecha cae a mitad de semana, ayuda adicional: «Los días anteriores de esa semana usan el horario previo.».
- **Tipo de horario** (`RadioCards` o `SegmentedRadio`; recomendado `SegmentedRadio`, ya existente): «Horario propio» y «Usar la plantilla por defecto ({total} h por semana)». Al elegir la plantilla, la tabla pasa a solo lectura mostrando los valores de la plantilla, con la nota «La persona usará la plantilla por defecto y seguirá sus cambios.» y el botón guarda «Usar la plantilla». Esta opción depende del punto abierto 1; si la API no la admite, la opción no se muestra y, para quien hoy usa la plantilla, el diálogo abre en «Horario propio» con la tabla copiada de la plantilla y la nota `InlineNotice tone="info"` «Se crea un horario propio a partir de la plantilla por defecto.».
- **Valor inicial**: el horario vigente de la persona; si usa la plantilla, los valores de la plantilla (en «Horario propio», con la nota anterior).
- **Descartar cambios**: `Escape`, «Cancelar» o la X con cambios sin guardar abren `ConfirmDialog` «¿Descartar los cambios?» («Los cambios en el horario no se han guardado.», botones «Seguir editando» y «Descartar cambios»). Sin cambios, cierra directo.
- **Guardar**: botón «Guardar horario»; en curso: «Guardando…» con spinner, campos y botones deshabilitados, `aria-busy`. Éxito: cierra, `toast.success` «Horario de Julián Gómez guardado. Rige desde el 28 de diciembre de 2026.», se recargan la lista y, si el diálogo se abrió desde el panel de detalle, el detalle; el foco vuelve al botón «Editar horario» de origen. Error: el diálogo se queda abierto con lo escrito y el mensaje en `FormError`/`InlineNotice tone="danger" role="alert"` arriba de los botones, más `toast.error`; el foco va al aviso.

Validaciones y mensajes (junto a cada campo, `aria-invalid`, `aria-describedby` con el id del error; al enviar con errores el foco va al primer campo inválido):

| Campo | Regla | Mensaje |
| --- | --- | --- |
| Vigente desde | Obligatorio | «Indica desde qué fecha rige el horario.» |
| Vigente desde | Fecha válida | «Escribe una fecha válida.» |
| Entrada | Obligatoria si el día trabaja | «Indica la hora de entrada.» |
| Salida | Obligatoria si el día trabaja | «Indica la hora de salida.» |
| Salida | Mayor que la entrada | «La hora de salida debe ser posterior a la de entrada.» |
| Almuerzo | Entero, 0 o más | «El almuerzo debe ser un número entero de minutos, de 0 en adelante.» |
| Almuerzo | Menor que la jornada bruta | «El almuerzo debe ser menor que la jornada de {x} h.» |
| Tabla | Al menos un día con «Trabaja» | «Marca al menos un día de trabajo.» |
| Tabla | Sin días repetidos | No aplica: cada día es una fila única. |

Errores de la API, en el aviso del diálogo: 400 con mensaje del servidor (en español) se muestra tal cual; 403: «No tienes permiso para cambiar este horario.»; 404: «No encontramos a esta persona. Actualiza la página e inténtalo de nuevo.»; 409 (ya existe una versión con esa fecha, punto abierto 10): «Ya existe un horario de esta persona que rige desde esa fecha. Elige otra fecha.»; red o 5xx: «No se pudo guardar el horario. Revisa tu conexión e inténtalo de nuevo.».

### 8.3 Diálogo «Editar plantilla por defecto» (solo jefe de área)

Mismo diálogo que 8.2 (`HorarioFormDialog` con `userId="default"`), con estas diferencias: título «Editar plantilla por defecto», descripción «Se aplica a todas las personas que no tengan un horario propio.», sin selector «Tipo de horario», y un `InlineNotice tone="info"` fijo: «El cambio afecta a {n} personas que usan la plantilla: {lista corta}.» (el número lo calcula la lista ya cargada; no es una regla de negocio nueva). Botón «Guardar plantilla». Éxito: «Plantilla por defecto guardada. Rige desde el {fecha}.».

### 8.4 Diálogo «Excepción de calendario» (solo jefe de área)

`Dialog size="md"` (560 px). Título «Nueva excepción» o «Editar excepción».

```
+------------------------------------------------------------+
| Nueva excepción                                       [X]  |
| Aplica a todas las personas del equipo.                    |
|                                                            |
| Desde *   [24/12/2026]      Hasta *   [24/12/2026]         |
| Para un solo día, deja la misma fecha en las dos.          |
|                                                            |
| Trabajo ese día *                                          |
| (•) Festivo (no se trabaja)   ( ) Medio día (50 %)         |
| ( ) Otro porcentaje   [  ] %                               |
|                                                            |
| Motivo *  [Nochebuena                              ]       |
| Por ejemplo: «Navidad». Máximo 120 caracteres.             |
|                                                            |
|                          [Cancelar]  [Guardar excepción]   |
+------------------------------------------------------------+
```

- «Trabajo ese día»: `SegmentedRadio`/`RadioCards` con «Festivo (no se trabaja)» (0 %), «Medio día (50 %)» y «Otro porcentaje» (habilita `Input type="number"` entero 0 a 100, sufijo «%»).
- Validaciones: Desde obligatoria («Indica la fecha inicial.»); Hasta obligatoria («Indica la fecha final.»); Hasta no anterior a Desde («La fecha final no puede ser anterior a la inicial.»); porcentaje entero de 0 a 100 («El porcentaje debe ser un número entero entre 0 y 100.»); Motivo obligatorio («Indica el motivo, por ejemplo «Navidad».») y de máximo 120 caracteres («El motivo no puede superar 120 caracteres.»; contador visible «n/120»; el tope de 120 es una propuesta, punto abierto 11).
- Aviso informativo cuando el rango incluye más de 31 días: «Es un rango largo ({n} días). Si es una ausencia de una persona, se registrará en la fase siguiente.».
- Éxito: `toast.success` «Excepción guardada: {motivo}.»; el foco vuelve a la fila editada o al botón «Nueva excepción».

## 9. Estados por bloque

| Bloque | Cargando | Vacío / sin datos | Error | Sin permiso |
| --- | --- | --- | --- | --- |
| Pantalla completa | `ModuleGate` muestra `PageHeader` y un esqueleto de 24 de alto mientras cargan los permisos. | | | `ModuleGate moduleKey="capacity"` con `NO_ACCESS_COPY.capacity` («No tienes acceso a la capacidad.»); la vista no se monta y no se hace ninguna petición. |
| Tira de indicadores | 4 `Skeleton` del tamaño de un tile; `aria-busy`. | Cuatro tiles en 0 con tono `success`. | Se oculta la tira (el error se informa en la matriz). | Igual que la pantalla. |
| Matriz | `DataView` en `loading` con 4 filas y 8 columnas; en móvil `CardListSkeleton`. El contador se oculta. Los botones de semana quedan habilitados. | **Sin personas en el alcance**: `EmptyState` icono `Users`, «No hay personas en tu alcance.», descripción «Asigna a alguien a un proceso para verlo aquí.». **Sin tareas ni horarios en el rango**: la matriz se muestra con «0 %» y «Holgura»; no se oculta. | `ErrorState` dentro de la tarjeta de la matriz con «Reintentar» (`onRetry` vuelve a pedir la semana actual del `?semana=`). | 403: «No tienes acceso a la capacidad de este equipo.» sin reintento. |
| Detalle de celda | Esqueleto (sección 5.4). | «No hay tareas planificadas esta semana.». | `ErrorState size="compact"` con «Reintentar». | «No tienes acceso al detalle de esta persona.». |
| Alertas | Un esqueleto por bloque. | Vacío propio de cada bloque (6.2 a 6.4) o «Todo en orden» (6.5). | Error propio por bloque con «Reintentar»; los demás bloques siguen visibles. | El bloque «Datos faltantes» no se monta para el integrante (que tampoco entra a esta vista). |
| Mi semana | Esqueleto de resumen, 7 filas de días y 3 de tareas. | «No tienes tareas planificadas esta semana.». Sin horario propio: nota de plantilla. | `ErrorState` con «Reintentar». | Igual que la pantalla. |
| Lista de horarios | `DataView loading` 3 filas, 6 columnas. | «No hay personas en tu alcance.». | `ErrorState` con «Reintentar». | Si el rol no puede ver la pestaña: redirección a «Mi semana». |
| Plantilla | `Skeleton` de una línea. | Sin plantilla cargada: `InlineNotice tone="warning"` «Todavía no hay una plantilla por defecto. Las personas sin horario propio aparecerán como «Sin capacidad».» y, para el jefe, el botón «Crear plantilla». | `ErrorState size="compact"`. | El líder ve el resumen sin botón. |
| Excepciones | `DataView loading` 3 filas. | `EmptyState size="inline"` «No hay festivos ni medios días en {año}.» y, para el jefe, el botón «Nueva excepción». | `ErrorState size="compact"`. | El líder ve la tabla sin acciones. |

Todo cambio de datos con petición en curso pone `aria-busy="true"` en el contenedor afectado.

## 10. Móvil (menos de 768 px, `md`)

Principios: sin desplazamiento horizontal del contenido principal (salvo la lista de vistas); objetivos táctiles de al menos 44 × 44 px con 8 px de separación (`gap-2`); campos de 44 px de alto (`h-11`); anchura mínima de referencia 320 px.

### 10.1 Navegación y barra de herramientas

La lista de vistas se desplaza horizontalmente y mantiene visible la actual. `Toolbar` apila: botones «Semana anterior» y «Semana siguiente» de 44 px a los lados del texto de la semana, «Esta semana» a ancho completo, «Ir a la semana del» a ancho completo, «Ordenar personas» a ancho completo y el contador debajo, alineado a la izquierda. La tira de indicadores queda en 2 columnas (el último tile impar ocupa la fila entera, comportamiento de `StatStrip`).

### 10.2 Matriz como tarjetas por persona

La tabla se oculta (`hidden md:block`) y se muestra `DataCardList` (`md:hidden`) con la ranura nueva `body` para la lista de semanas. Se montan ambas variantes y el corte es por CSS, como en BL-024. Cada tarjeta: nombre como título, `Badge outline` «Plantilla por defecto» como badge, el atrasado como `note` y la lista de las 6 semanas en `body`. `tone="danger"` si alguna semana del rango está en `SOBRECARGA` (siempre acompañado del badge de texto de la semana).

```
+--------------------------------------+
| Julián Gómez                         |
| (!) Atrasado: 6,5 h · 2 tareas       |
|                                      |
| 14–20 dic · Esta semana              |
| 73 %  [v] Normal                     |
| 30,5 h de 42 h                       |
|--------------------------------------|
|#21–27 dic                            |
|#118 %  [X] Sobrecarga                |
|#35 h de 29,75 h · 2 días sobre cap.  |
|--------------------------------------|
| 28 dic–3 ene                         |
| 59 %  [v] Holgura                    |
| 20 h de 34 h                         |
|--------------------------------------|
|#4–10 ene                             |
|#95 %  [!] En el límite               |
|#40 h de 42 h · 1 día sobre cap.      |
|--------------------------------------|
| 11–17 ene                            |
| 29 %  [v] Holgura · 12 h de 42 h     |
|--------------------------------------|
| 18–24 ene                            |
| 0 %  [v] Holgura · 0 h de 42 h       |
+--------------------------------------+
```

- Cada semana es un `button` de ancho completo con `min-h-11`; toca para abrir el detalle. Las semanas con `EN_LIMITE` o `SOBRECARGA` usan `border-l-4` y fondo tenue como la celda de escritorio.
- Orden de las personas: el del selector «Ordenar personas». Las tarjetas se paginan (`DataTablePagination`, 25 por página) como el resto de listados.
- Semántica: `ul` rotulada «Capacidad semanal por persona» > `li` por persona > `ul` de semanas > `li` > `button`. Sin `role="grid"`.

### 10.3 Detalle de la semana

El `Sheet` ocupa todo el ancho (`w-full`) y todo el alto (`h-dvh`); la cabecera con el botón «Cerrar» (44 px) queda fija arriba. Los botones «Semana anterior» y «Semana siguiente» van en una fila fija al pie del panel (`sticky bottom-0 bg-card`, 44 px). Los días pasan de tabla a tarjetas de dos líneas:

```
+--------------------------------------+
| Detalle de la semana            [X]  |
| Julián Gómez                         |
| 21 al 27 de diciembre de 2026        |
|--------------------------------------|
| 118 %  [X] Sobrecarga                |
| 35 h de 29,75 h · 2 días sobre cap.  |
|--------------------------------------|
| Días de la semana                    |
| Mié 23 dic                           |
|   Capacidad 8,5 h · Planificado      |
|   12,5 h  [!] Sobre capacidad +4 h   |
| Jue 24 dic                           |
|   Capacidad 4,25 h · Planificado     |
|   10,5 h  [!] Sobre capacidad        |
|   +6,25 h · Medio día                |
| Vie 25 dic                           |
|   Capacidad 0 h · Festivo · Navidad  |
| (los siete días, uno bajo otro)      |
|--------------------------------------|
| Tareas de la semana (5)              |
| PRY-0008 · Tablero de ventas  35 h   |
| [T03] Levantar requerimientos...     |
|   12 h · 21–23 dic · Avance 0 %      |
|   [En curso]                         |
| ...                                  |
|--------------------------------------|
| Total de la semana              35 h |
| [< Semana anterior] [Siguiente >]    |
+--------------------------------------+
```

La fila de total de los días y la de tareas se mantienen visibles al pie de su lista. El botón «Editar horario de {nombre}» pasa a ancho completo (44 px) bajo el total.

### 10.4 Alertas y horarios

Los tres bloques de alertas se apilan en una columna. «Datos faltantes» usa `DataCardList` (6.3). «Horarios del equipo» y «Festivos y medios días» usan `DataCardList` con título = persona o motivo, `badges` = origen o tipo de trabajo, `meta` = horario, horas por semana y vigencia, y `actions` = menú «…» (`RowActions menuOnly`, 44 px) con «Editar horario».

### 10.5 Diálogos de horario y excepción

`Dialog` ocupa la pantalla completa (`max-h-dvh`, sin esquinas redondeadas, contenido con scroll y pie fijo). Cada día pasa de fila de tabla a tarjeta:

```
+--------------------------------------+
| Editar horario de Julián Gómez  [X]  |
|--------------------------------------|
| Vigente desde *                      |
| [28/12/2026]                         |
|                                      |
| Tipo de horario                      |
| [Horario propio] [Plantilla]         |
|                                      |
| Lunes                    [x] Trabaja |
|   Entrada     Salida                 |
|   [07:30]     [17:00]                |
|   Almuerzo (min)       Horas netas   |
|   [60]                 8,5 h         |
|--------------------------------------|
| Viernes                  [x] Trabaja |
|   Entrada     Salida                 |
|   [07:30]     [16:30]                |
|   Almuerzo (min)       Horas netas   |
|   [60]                 8 h           |
|--------------------------------------|
| Sábado                   [ ] Trabaja |
|   No trabaja                         |
|--------------------------------------|
| [Copiar el lunes a los demás días]   |
|--------------------------------------|
| Total semanal: 42 h  (role=status)   |
| [Cancelar]     [Guardar horario]     |
+--------------------------------------+
```

Entrada y salida van en dos columnas (`grid-cols-2 gap-3`); el almuerzo y las horas netas en la fila siguiente. Todos los controles miden 44 px de alto. El interruptor «Trabaja» es un `Switch` en táctil (≥ 44 px de área) y una `Checkbox` en escritorio. Los mensajes de error aparecen bajo el campo y el foco va al primer campo inválido, desplazando la pantalla si hace falta.

## 11. Accesibilidad

### 11.1 Matriz (tabla semántica y cuadrícula)

- `<table role="grid" aria-label="Capacidad semanal por persona">` con `<caption className="sr-only">`: «Capacidad semanal por persona. Cada celda indica utilización, estado, horas planificadas frente a capacidad y días sobre capacidad. Pulsa Intro en una celda para ver el detalle de la semana.».
- Cabeceras: `th scope="col"` en Persona, Atrasado y cada semana (con `abbr` o texto completo «Semana del 21 al 27 de diciembre» como `sr-only` dentro del `th` junto al rango corto); `th scope="row"` en el nombre de cada persona. Las celdas de semana son `td role="gridcell"`.
- Teclado (roving tabindex; una sola parada de tabulación en la matriz): `←` `→` mueven entre semanas; `↑` `↓` entre personas; `Inicio` y `Fin` van a la primera y última semana de la fila; `Ctrl+Inicio` y `Ctrl+Fin` a la primera y última celda; `Intro` o `Espacio` abren el detalle; `Esc` cierra el panel y devuelve el foco a la celda. La celda con foco lleva `tabindex="0"` y las demás `-1`. `Tab` sale de la matriz hacia las alertas.
- La columna «Atrasado» no es interactiva en la fase 1; es texto en la fila de la persona.

### 11.2 Lectura de cada estado por el lector de pantalla

| Estado | Lectura de la celda (ejemplo) |
| --- | --- |
| `HOLGURA` | «Julián Gómez, semana del 28 de diciembre al 3 de enero. 59 %, Holgura, 20 horas planificadas de 34 horas de capacidad.» |
| `NORMAL` | «Julián Gómez, semana del 14 al 20 de diciembre. 73 %, Normal, 30,5 horas planificadas de 42 horas de capacidad.» |
| `EN_LIMITE` | «Ana Torres, semana del 11 al 17 de enero. 100 %, En el límite, 42 horas planificadas de 42 horas de capacidad.» |
| `SOBRECARGA` | «Julián Gómez, semana del 21 al 27 de diciembre. 118 %, Sobrecarga, 35 horas planificadas de 29,75 horas de capacidad, 2 días sobre capacidad.» |
| `SIN_CAPACIDAD` | «Camilo Ruiz, semana del 1 al 7 de febrero. Sin capacidad, 8 horas planificadas de 0 horas de capacidad.» |
| Sin jornada | «Camilo Ruiz, semana del 1 al 7 de febrero. Sin jornada, sin horas planificadas.» |

La celda actual también lleva en la cabecera de su columna `aria-current="date"`. El texto «días sobre capacidad» solo se lee cuando es mayor que 0.

### 11.3 Foco, regiones y anuncios

- Foco visible siempre (`--ring`), también dentro de celdas, enlaces de pestañas y diálogos. Sin trampas de foco: el `Sheet` y los `Dialog` usan el atrapamiento de Radix y devuelven el foco a su disparador. Orden natural: navegación de vistas, tira de indicadores, barra de herramientas, «¿Cómo se calcula?», matriz (una parada), leyenda, alertas.
- `role="status"` en: el contador de la barra de herramientas («Mostrando 3 personas · 6 semanas…»), el anuncio de cambio de semana dentro del panel, el total semanal del diálogo de horario y el aviso «Todo en orden». Los números de la tira de indicadores no son regiones vivas (no cambian solos). Los avisos que aparecen por un evento (errores de guardado) usan `role="alert"`.
- `StatTile` con `href` se lee como enlace: «Sobrecarga, 2 personas, en las próximas 6 semanas, enlace».
- Los `toast` usan la región `aria-live` del sistema (`sonner`).
- Con `prefers-reduced-motion` no se añade ninguna transición nueva; el panel lateral usa la animación estándar del `Sheet`, que ya se reduce.

### 11.4 Contraste y color

- Marca GIBO: texto 4,5:1 y bordes de controles 3:1, en claro y en oscuro. Los badges semánticos reutilizan las parejas ya medidas en `docs/design/identidad-color-menu.md` §4 (entre 4,74 y 5,46). Hay que **medir**, en los dos temas, las parejas que esta vista añade y no están medidas: texto de `neutral` sobre `bg-card` y sobre `bg-neutral-subtle/50`; texto de `info` sobre `bg-info-subtle`; `text-foreground` y `text-muted-foreground` sobre `bg-danger-subtle/50` y `bg-warning-subtle/50` (fondo de las celdas); `text-warning` sobre `bg-card` («Atrasado»); `text-link` sobre `bg-card`; borde de la casilla «Trabaja» sobre `bg-card`. Adjuntar los valores en el PR.
- Nunca solo color: estado con etiqueta e icono; día sobre capacidad con texto y número; festivo y medio día con texto; el borde izquierdo y el fondo de la celda refuerzan, no sustituyen.
- Zoom y reflujo: a 320 px con 400 % de zoom no hay desplazamiento horizontal del contenido principal (la matriz se convierte en tarjetas).
- Idioma: los componentes mantienen `lang="es"` de la página; los códigos (`PRY-0008-T03`) llevan el texto «Código» oculto de `IdChip`.

## 12. Componentes

### 12.1 Existentes que se reutilizan

`PageLayout`, `PageHeader`, `Toolbar`, `ModuleGate`, `NO_ACCESS_COPY.capacity`, `DataView`, `Table` (con `scrollLabel`), `SortableTableHead`, `DataTablePagination`, `DataCardList`, `CardListSkeleton`, `Section`, `StatStrip`, `StatTile`, `StatusBadge` (extendido), `Badge`, `IdChip`, `InlineNotice`, `EmptyState`, `ErrorState`, `ConfirmDialog`, `Dialog`, `Sheet`, `Button`, `Input`, `Label`, `Select`, `Checkbox`, `Switch`, `SegmentedRadio`, `Field`, `FilterField`, `Skeleton`, `RowActions` (con `menuOnly`), `TaskProgressBar`.

### 12.2 Nuevos

| Componente | Props | Notas |
| --- | --- | --- |
| `CapacidadVistasNav` | `actual: 'semanal' \| 'mi-semana' \| 'horarios' \| 'mensual'`; `role: 'JEFE' \| 'LIDER' \| 'INTEGRANTE'` (o las banderas equivalentes de `useActor()`) | `nav` con enlaces; oculta las vistas que el rol no puede ver. |
| `SelectorSemana` | `weekStart: string` (lunes, `AAAA-MM-DD`); `onChange: (weekStart: string) => void`; `currentWeekStart: string`; `weeksVisible?: number` | Botones anterior, siguiente y «Esta semana», más el campo de fecha que ajusta al lunes. |
| `CapacidadSemanalView` | ninguna (lee `searchParams`) | Orquesta tira, aviso, barra, matriz y alertas. |
| `MatrizSemanal` | `weeks: SemanaCol[]`; `rows: FilaPersona[]`; `onOpenCell: (userId: string, weekStart: string, origin: HTMLElement) => void`; `activeCell?: { userId: string; weekStart: string }`; `currentWeekStart: string` | `role="grid"`, roving tabindex. Tipos tomados del cliente tipado generado, no copiados. |
| `CeldaSemana` | `cell: CeldaCapacidad` (utilización, estado, planificado, capacidad, días sobre capacidad); `personName: string`; `weekLabel: string`; `active: boolean`; `tabIndex: 0 \| -1`; `onOpen: () => void` | Dibuja las cuatro líneas y el resumen para lectores. |
| `TarjetasSemanal` | `rows`, `weeks`, `onOpenCell` | Envuelve `DataCardList` con la ranura `body`. |
| `StatusBadge kind="capacityWeek"` | `value: 'HOLGURA' \| 'NORMAL' \| 'EN_LIMITE' \| 'SOBRECARGA' \| 'SIN_CAPACIDAD'` | Etiquetas e iconos de la sección 4.3. Texto exacto del badge = etiqueta (los E2E la buscan con `exact: true`). |
| `DetalleSemanaSheet` | `open: boolean`; `onOpenChange: (open: boolean) => void`; `userId: string`; `weekStart: string`; `onWeekChange: (weekStart: string) => void`; `canEditSchedule: boolean`; `onEditSchedule: (userId: string) => void`; `returnFocusTo?: HTMLElement \| null` | Panel lateral. |
| `DetalleSemana` | `userId: string`; `weekStart: string`; `layout: 'panel' \| 'page'` | Resumen, días y tareas; usado por el panel y por «Mi semana». |
| `DiasSemanaLista` | `days: DiaCapacidad[]` (fecha, capacidad, planificado, excepción, laborable) | Tabla en escritorio, tarjetas en < sm. |
| `TareasSemanaLista` | `tasks: TareaSemana[]`; `plannedTotal: number` | Agrupa por solicitud; `IdChip`; marca «Fuera de horario». |
| `AlertasCapacidad` | `weeks: SemanaCol[]`; `onViewDetail: (userId: string, weekStart: string) => void`; `canSeeDataGaps: boolean` | Tres bloques y el estado «todo en orden». |
| `MiSemanaView` | ninguna | Mi semana. |
| `HorariosView` | ninguna | Lista, plantilla y excepciones. |
| `HorarioFormDialog` | `open`; `onOpenChange`; `userId: string \| 'default'`; `personName?: string`; `initial: HorarioVigente`; `defaultSchedule: HorarioVigente`; `usesDefault: boolean`; `onSaved: () => void` | Diálogo de las secciones 8.2 y 8.3. |
| `HorarioDiaRow` | `weekday: 1..7`; `value: { works: boolean; start: string; end: string; breakMinutes: string }`; `errors: Partial<Record<'start' \| 'end' \| 'break', string>>`; `onChange`; `disabled: boolean` | Fila (escritorio) o tarjeta (móvil). |
| `ExcepcionFormDialog` | `open`; `onOpenChange`; `initial?: ExcepcionCalendario`; `onSaved: () => void` | Diálogo 8.4. |
| `formatScheduleSummary(days)` | `(days: DiaHorario[]) => string` | Agrupa días iguales: «Lun–Jue 7:30–17:00 · Vie 7:30–16:30». Solo presentación. |
| `DataCardList` (ranura `body`) | `body?: React.ReactNode` en `DataCard` | Se pinta entre los badges y los metadatos. |

Verificar al implementar: que `formatHours` conserve hasta dos decimales (29,75 h y 4,25 h); si redondea a uno, añadir un parámetro de decimales sin cambiar el comportamiento actual. Que `SheetContent side="right"` admita `w-full` en móvil (la variante `right` ya existe). Que `StatTile` acepte los tonos `danger`, `warning` y `success` (si el nombre difiere, usar el equivalente de `VALUE_TONES`).

## 13. Tokens Tailwind

Solo tokens semánticos; prohibido `text-gray-*`, `bg-blue-*`, hex y `text-primary` para texto.

| Uso | Tokens |
| --- | --- |
| Tarjeta de matriz, panel y secciones | `bg-card`, `rounded-xl`, `shadow-card`, `border` de baja opacidad |
| Columna Persona fija | `sticky left-0 z-10 bg-card` |
| Cabecera de la semana actual | `bg-primary-subtle/40`, `border-t-2 border-primary` |
| Celda activa | `bg-primary-subtle` |
| Hover de celda | `hover:bg-muted/50` |
| Celda `EN_LIMITE` | `border-l-4 border-l-warning bg-warning-subtle/50` |
| Celda `SOBRECARGA` | `border-l-4 border-l-danger bg-danger-subtle/50` |
| Celda `SIN_CAPACIDAD` | `border-l-4 border-l-neutral bg-neutral-subtle/50` |
| Badges | `bg-info-subtle text-info border-info-border`; `bg-success-subtle text-success border-success-border`; `bg-warning-subtle text-warning border-warning-border`; `bg-danger-subtle text-danger border-danger-border`; `bg-neutral-subtle text-neutral border-neutral-border` (los resuelve `StatusBadge`) |
| Tarjetas móviles | `bg-muted/40`, `rounded-lg`, `dark:ring-1 dark:ring-inset dark:ring-border` (ya en `DataCardList`), `tone="danger"` para sobrecarga |
| Texto | `text-foreground`, `text-muted-foreground`, `text-link` (enlaces), `text-meta` (13/18 px), `tabular-nums` en cifras, `font-semibold` en utilización |
| Códigos | `IdChip` (`font-mono`) |
| Foco | `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring` (hacia dentro en celdas: `outline-offset-[-2px]`) |
| Atrasado | `text-warning` con icono `AlarmClock` |
| Navegación de vistas | enlace actual `border-b-2 border-primary text-foreground`; resto `text-muted-foreground hover:text-foreground` |
| Panel lateral | `w-full sm:max-w-[560px]`, `bg-card` |
| Táctil | `min-h-11`, `size-11`, `h-11` en < md (`pointer-coarse:` donde ya exista el patrón) |

Fuentes: Inter para la interfaz y Montserrat solo en titulares (`PageHeader`, ya resuelto). Tema oscuro: los tokens cambian solos; revisar visualmente el borde izquierdo y los fondos tenues de las celdas, que deben seguir distinguiéndose de `bg-card` en «Dark Tech».

## 14. Textos exactos (español)

| Elemento | Texto |
| --- | --- |
| Título de página | «Capacidad» |
| Descripción, Semanal | «Horas planificadas frente al horario de cada persona, semana a semana, dentro de tu alcance.» |
| Descripción, Mi semana | «Tu horario frente a las tareas que te tocan esta semana.» |
| Descripción, Horarios | «Horario de trabajo de cada persona, plantilla por defecto y festivos.» |
| Navegación | `aria-label` «Vistas de capacidad»; «Semanal», «Mi semana», «Horarios», «Mensual» |
| Ayuda | «¿Cómo se calcula?» (texto de la sección 2.3) |
| Tira de indicadores | `aria-label` «Resumen de capacidad»; «Sobrecarga», «En el límite», «Atrasado», «Datos faltantes» |
| Pistas de la tira | «en las próximas {n} semanas»; «{x} h en total»; «sin responsable, fechas u horas» |
| Selector de semana | «Semana anterior», «Semana siguiente», «Esta semana», «Semana del {14} al {20} de {dic.} de {2026}», «Ir a la semana del», «Se muestra la semana que empieza el lunes {fecha}.» |
| Orden | «Ordenar personas»; «Nombre (A–Z)»; «Mayor utilización primero» |
| Contador | «Mostrando {n} personas · {m} semanas desde el {fecha}»; «Mostrando 1 persona · …» |
| Matriz | Sección «Matriz de capacidad semanal»; columnas «Persona», «Atrasado», rango de semana; «Esta semana»; «(tú)» |
| Aviso de plantilla | «{Nombre} usa la plantilla por defecto. Su capacidad es una estimación hasta que se le defina un horario propio.» / «{n} personas usan la plantilla por defecto: {lista}. Su capacidad es una estimación hasta que se les defina un horario propio.»; botón «Ir a Horarios» |
| Insignia de fila | «Plantilla por defecto»; tooltip «Esta persona no tiene horario propio. Se usa la plantilla por defecto ({total} h por semana).» |
| Estados | «Holgura», «Normal», «En el límite», «Sobrecarga», «Sin capacidad» |
| Celda | «{n} %»; «{p} h de {c} h»; «{n} días sobre capacidad»; «1 día sobre capacidad»; «Sin jornada»; tooltip «Incluye festivos o medios días: {motivos}.» |
| Atrasado | «{h} h»; «{n} tareas»; «1 tarea»; «Sin atrasos»; tooltip de la cabecera «Tareas sin terminar con fecha de fin anterior a esta semana. No se suman a ninguna semana.» |
| Leyenda | «Leyenda de estados»: «Holgura: hasta {70} %», «Normal: entre {70} % y {90} %», «En el límite: desde {90} % hasta 100 %», «Sobrecarga: más de 100 %», «Sin capacidad: hay horas planificadas y la persona no trabaja esa semana» |
| Panel de detalle | «Detalle de la semana»; «Cerrar»; «Semana anterior»; «Semana siguiente»; «{h} h planificadas de {c} h de capacidad»; «Días de la semana»; «Tareas de la semana ({n})»; «Total de la semana»; «Es igual al planificado de la celda.»; «Editar horario de {nombre}» |
| Estado del día | «Dentro de la capacidad»; «Sobre capacidad (+{x} h)»; «Medio día»; «Festivo · {motivo}»; «No laborable» |
| Tarea | «Fuera de horario»; tooltip «Las fechas de esta tarea caen en días sin trabajo. Sus horas se cargaron en el primer día laborable siguiente.»; «Avance {n} %»; «Abrir en Planificación» |
| Detalle vacío | «No hay tareas planificadas esta semana.» · «Las horas de esta persona quedan libres.» |
| Alertas | «Alertas»; «Personas por atender ({n})»; «Próximas {n} semanas, desde esta semana.»; «(esta semana)»; «Ver detalle»; «Ver las {n} restantes»; «Atrasado por persona ({n})»; «Total: {h} h en {n} tareas»; «Tareas con datos faltantes ({n})»; «Estas tareas no pesan en la capacidad hasta que se completen.» |
| Motivos | «Sin responsable», «Sin fechas», «Sin horas estimadas» |
| Vacíos de alertas | «Nadie supera su capacidad en las próximas {n} semanas.»; «Nadie tiene tareas atrasadas.»; «Todas las tareas tienen responsable, fechas y horas.» |
| Todo en orden | Título «Todo en orden»: «Nadie supera su capacidad en las próximas {n} semanas, no hay tareas atrasadas y todas las tareas tienen responsable, fechas y horas.» |
| Mi semana | «Tu semana»; «Tu horario: {resumen} · {h} h por semana · rige desde el {fecha}»; «Usas la plantilla por defecto: {resumen} · {h} h por semana. Pide a tu jefe o líder que defina un horario propio si es distinto.»; «Editar mi horario»; «Tienes {h} h atrasadas en {n} tareas, anteriores a esta semana. No se suman a ninguna semana.»; «No tienes tareas planificadas esta semana.» · «Tu semana está libre.» |
| Horarios | «Horarios del equipo ({n})»; columnas «Persona», «Horario», «Horas por semana», «Rige desde», «Origen», «Acción»; «Propio»; «Plantilla por defecto»; «Editar horario»; «Plantilla por defecto»: «Se aplica a quien no tiene horario propio.»; «Editar plantilla»; «Crear plantilla»; «Solo el jefe de área puede cambiar la plantilla.»; «Festivos y medios días»: «Afectan a todas las personas.»; «Año»; «Nueva excepción»; «Festivo (0 %)»; «Medio día (50 %)»; «{n} % trabajado»; «Editar»; «Eliminar» |
| Diálogo de horario | «Editar horario de {nombre}»; «Define la hora de entrada, la de salida y el almuerzo de cada día. Lo que dejes sin marcar se cuenta como día sin trabajo.»; «Vigente desde»; «Rige desde esa fecha. Los días anteriores conservan el horario previo.»; «Los días anteriores de esa semana usan el horario previo.»; «Tipo de horario»; «Horario propio»; «Usar la plantilla por defecto ({total} h por semana)»; columnas «Día», «Trabaja», «Entrada», «Salida», «Almuerzo (min)», «Horas netas»; «No trabaja»; «60 min = 1 hora»; «Copiar el lunes a los demás días de trabajo»; «Completa primero el lunes.»; «Total semanal: {h} h»; «Total semanal: {h} h (hay días con errores)»; «Cancelar»; «Guardar horario»; «Guardando…»; «Usar la plantilla» |
| Aviso de fecha pasada | «Esta fecha es anterior a esta semana y cambiaría la capacidad de semanas pasadas.» |
| Aviso de plantilla (diálogo) | «Se crea un horario propio a partir de la plantilla por defecto.»; «La persona usará la plantilla por defecto y seguirá sus cambios.» |
| Descartar | «¿Descartar los cambios?» · «Los cambios en el horario no se han guardado.» · «Seguir editando» · «Descartar cambios» |
| Éxito | «Horario de {nombre} guardado. Rige desde el {fecha}.»; «Plantilla por defecto guardada. Rige desde el {fecha}.»; «Excepción guardada: {motivo}.»; «Excepción eliminada.» |
| Errores de horario | Los de la tabla de 8.2 |
| Plantilla (diálogo) | «Editar plantilla por defecto»; «Se aplica a todas las personas que no tengan un horario propio.»; «El cambio afecta a {n} personas que usan la plantilla: {lista}.»; «Guardar plantilla» |
| Excepción (diálogo) | «Nueva excepción» / «Editar excepción»; «Aplica a todas las personas del equipo.»; «Desde», «Hasta»; «Para un solo día, deja la misma fecha en las dos.»; «Trabajo ese día»; «Festivo (no se trabaja)»; «Medio día (50 %)»; «Otro porcentaje»; «Motivo»; «Por ejemplo: «Navidad». Máximo 120 caracteres.»; «Guardar excepción»; errores: «Indica la fecha inicial.», «Indica la fecha final.», «La fecha final no puede ser anterior a la inicial.», «El porcentaje debe ser un número entero entre 0 y 100.», «Indica el motivo, por ejemplo «Navidad».», «El motivo no puede superar 120 caracteres.» |
| Eliminar excepción | «¿Eliminar la excepción «{motivo}»?» · «Las semanas que incluyan esas fechas volverán a calcularse con la capacidad completa.» · «Eliminar excepción» |
| Vacíos | «No hay personas en tu alcance.» · «Asigna a alguien a un proceso para verlo aquí.»; «No hay festivos ni medios días en {año}.»; «Todavía no hay una plantilla por defecto. Las personas sin horario propio aparecerán como «Sin capacidad».» |
| Errores de carga | Los textos estándar de `ErrorState` con «Reintentar»; 403: «No tienes acceso a la capacidad de este equipo.» y «No tienes acceso al detalle de esta persona.» |
| Sin permiso (módulo) | «No tienes acceso a la capacidad.» (`NO_ACCESS_COPY.capacity`, sin cambios) |

## 15. Criterios de aceptación visuales

1. `/activos/capacidad` abre «Semanal» para jefe y líder, y «Mi semana» para el integrante; `?vista=mensual` muestra la vista mensual actual con el mismo comportamiento y la misma apariencia, más la navegación de vistas.
2. La página tiene un único `h1` «Capacidad»; la vista actual se indica con `aria-current="page"` en la navegación y es la única con subrayado.
3. La matriz muestra una fila por persona y una columna por semana devuelta por la API (6 por defecto), con las columnas Persona y Atrasado antes de las semanas; la columna de la semana actual se distingue con el texto «Esta semana».
4. Cada celda muestra, sin abrir nada, utilización, estado con etiqueta e icono, horas planificadas de capacidad y (cuando es mayor que 0) los días sobre capacidad.
5. En el caso de la sección 9 del contrato, la celda de Julián Gómez del 21 al 27 de diciembre de 2026 muestra «118 %», «Sobrecarga», «35 h de 29,75 h» y «2 días sobre capacidad». Sin las excepciones de festivo y medio día, la misma celda muestra «83 %», «Normal», «35 h de 42 h» y «2 días sobre capacidad».
6. Los cinco estados se distinguen sin usar el color: se pueden identificar en una captura en escala de grises por su texto e icono.
7. Una persona que usa la plantilla por defecto lleva la insignia «Plantilla por defecto» en su fila y el aviso informativo sobre la matriz; si ninguna la usa, no hay aviso.
8. Al abrir una celda (clic, `Intro` o `Espacio`), se abre el panel lateral con los siete días y la lista de tareas; el panel muestra capacidad y planificado de cada día, marca los días sobre capacidad, los festivos y los medios días, y la suma de las horas de las tareas es igual al planificado de la celda (35 h en el ejemplo).
9. Cada tarea del panel muestra su `IdChip` (código de tarea al copiar `PRY-0008-T03`), el `IdChip` de su solicitud en el encabezado del grupo, título, fechas, avance, estado, horas en la semana y la marca «Fuera de horario» cuando corresponde.
10. Con el panel abierto, «Semana anterior» y «Semana siguiente» cambian el contenido sin cerrarlo y el foco permanece en el botón; `Esc` cierra el panel y el foco vuelve a la celda de origen.
11. El panel de alertas muestra, en este orden, personas por atender (sobrecarga primero, luego en el límite), atrasado por persona y datos faltantes con motivo, códigos y enlace «Abrir en Planificación»; con los tres vacíos aparece solo el aviso «Todo en orden».
12. Los cuatro indicadores de la tira coinciden con el contenido de los bloques de alertas y sus enlaces llevan al bloque correspondiente.
13. «Mi semana» no muestra matriz; para el integrante solo aparece su propia información y no aparecen los botones de editar horario.
14. El diálogo de horario precargado con el caso del contrato muestra «8,5 h» de lunes a jueves, «8 h» el viernes y «Total semanal: 42 h»; al cambiar la salida del viernes a 16:00 el total pasa a «41,5 h» sin guardar.
15. Con una salida igual o anterior a la entrada, el campo muestra «La hora de salida debe ser posterior a la de entrada.» junto al campo y el foco va a él al intentar guardar; con almuerzo mayor o igual que la jornada, «El almuerzo debe ser menor que la jornada de {x} h.».
16. Solo el jefe de área ve «Editar plantilla», «Nueva excepción», «Editar» y «Eliminar» de excepciones; el líder ve esas secciones en solo lectura con la nota correspondiente; el integrante no entra a «Horarios».
17. Cargando, vacío, error y sin permiso de cada bloque coinciden con la tabla de la sección 9; un error en un bloque de alertas no oculta los demás.
18. Por debajo de 768 px la matriz se sustituye por tarjetas por persona con todas las semanas; no hay desplazamiento horizontal del contenido a 320 px; todos los controles táctiles miden al menos 44 × 44 px y están separados al menos 8 px.
19. En móvil el panel de detalle ocupa toda la pantalla con «Cerrar» siempre visible, y los diálogos de horario y excepción ocupan toda la pantalla con el total y los botones fijos al pie.
20. La matriz tiene una sola parada de tabulación, navega con las flechas, `Inicio`, `Fin` y `Ctrl+Inicio`/`Ctrl+Fin`, y cada celda se lee como en la tabla de 11.2.
21. Los contadores («Mostrando…», total semanal, «Todo en orden», cambio de semana en el panel) tienen `role="status"`.
22. Contraste: todos los pares de la sección 11.4 cumplen 4,5:1 (texto) y 3:1 (bordes de controles) en claro y en oscuro, con los valores medidos adjuntos en el PR.
23. Todos los textos son los de la sección 14, con tildes, y `npm run check:encoding` pasa.
24. Solo se usan tokens semánticos; no aparece ningún color crudo de Tailwind ni valor hexadecimal.
25. E2E (Playwright, 1280 px y 375 px): abrir la matriz, abrir el detalle de una celda, editar el horario de una persona, y comprobar que `?vista=mensual` carga la vista mensual. axe sin violaciones en ambas anchuras y en ambos temas.

## 16. Puntos abiertos para la API o el producto

Cada punto lleva mi recomendación (**Recomendación**). Las pantallas están diseñadas con el supuesto de la recomendación; si se decide otra cosa, solo cambia el elemento indicado.

1. **Volver a la plantilla por defecto.** El contrato crea versiones de horario con `PUT /capacity/schedules/{userId}`, pero no dice cómo una persona con horario propio vuelve a usar la plantilla. Afecta a la opción «Usar la plantilla por defecto» del diálogo (8.2). **Recomendación:** que el `PUT` admita `useDefault: true` (crea una versión «sin días» que apunta a la plantilla) o un endpoint de baja de la versión propia. Si no entra en la fase 1, se oculta esa opción (hay un plan alterno en 8.2).
2. **Semana con capacidad 0 y planificado 0.** El contrato define `SIN_CAPACIDAD` solo si hay planificado. **Recomendación:** que la API devuelva `utilizacion: null` y `estado: null` en ese caso, y la web muestre «Sin jornada» (sección 4.3). No inventar un sexto estado.
3. **Parámetros en la respuesta de `weekly`.** Para el texto «¿Cómo se calcula?» y la leyenda hacen falta `UMBRAL_HOLGURA`, `UMBRAL_LIMITE`, `FACTOR_DEDICACION` y `SEMANAS_VISTA`. **Recomendación:** incluirlos en un objeto `parametros` de la respuesta de `GET /capacity/weekly`. Sin ellos, el texto y la leyenda omiten las cifras.
4. **Campos que necesita el detalle de la semana.** Para marcar festivos y medios días y explicar cada día hace falta, por día: `fecha`, `capacidad`, `planificado`, `sobreCapacidad` (booleano), `laborable` (booleano; falso si el horario no trabaja ese día) y `excepcion` (`{ motivo, workPercent }` o `null`). Por tarea: `id`, `code`, `title`, `requestId`, `requestCode`, `requestTitle`, `phaseId`, `startDate`, `endDate`, `progress`, `status`, `horasEnSemana`, `fueraDeHorario`. Opcional: `horasRestantes` de la tarea. **Recomendación:** definirlos así en el DTO de `weekly/detail`. También en `weekly`, por celda: `semanaTieneExcepcion` (booleano) para el icono de la sección 4.3 (si no llega, el icono no se muestra).
5. **Lista de tareas atrasadas.** `weekly` informa horas y cantidad por persona, pero no las tareas, y por eso la fila de atrasado no tiene enlace. **Recomendación:** `GET /capacity/weekly/overdue?userId=` (o un campo `atrasadoTareas` en `weekly/detail`) con código, título, fecha de fin y horas restantes, para listar las tareas en un panel igual al de detalle y con enlace a Planificación. No es obligatorio en la fase 1.
6. **Datos de `data-gaps`.** Cada fila necesita `taskId`, `taskCode`, `title`, `requestId`, `requestCode`, `phaseId`, `responsableNombre` (si lo hay) y `motivos[]` con los valores `SIN_RESPONSABLE`, `SIN_FECHAS`, `SIN_HORAS`. **Recomendación:** definirlos así. Y que el enlace a Planificación pueda abrir la tarea: hoy `/seguimiento/plan?requestId=…&phaseId=…` abre la fase; un parámetro `taskId` resaltaría la tarea. No bloquea.
7. **Datos de la persona en `weekly` y `schedules`.** Cada fila necesita `userId`, `userName`, `usaPlantillaPorDefecto` (booleano), `horasSemanales` (total del horario vigente) y `vigenteDesde`. **Recomendación:** incluirlos en `weekly`; `schedules` ya devuelve el horario vigente y el total.
8. **Persona propia.** «Mi semana» necesita saber el `userId` de quien consulta. **Recomendación:** usar el del contexto de actor (`useActor()`); si no lo expone, aceptar `userId=me` en `weekly` y `weekly/detail`.
9. **Fecha de vigencia en el pasado.** El contrato admite cualquier `effectiveFrom`. Una fecha pasada cambia la capacidad de semanas ya cerradas. **Recomendación:** que la API la acepte pero la web avise (sección 8.2). Si el producto prefiere impedirlo, que la API rechace con 400 las fechas anteriores al lunes de la semana actual y se cambie el aviso por un error.
10. **Versión duplicada.** El contrato dice «único por (`userId`, `effectiveFrom`)». **Recomendación:** que guardar de nuevo con la misma fecha responda 409 con mensaje en español (la web ya lo contempla en 8.2); si prefiere reemplazar la versión, avisar al usuario en el diálogo («Esto reemplazará el horario que rige desde esa fecha.»).
11. **Longitud del motivo de una excepción.** El contrato no fija límite. **Recomendación:** 120 caracteres, validado en la API; la web solo lo muestra.
12. **Horario vacío.** Un horario sin ningún día de trabajo da capacidad 0 y todo lo planificado se vería como «Sin capacidad». **Recomendación:** que la API rechace un horario sin días con 400 y la web lo impida antes con «Marca al menos un día de trabajo.».
13. **Próximos cambios de horario.** `GET /capacity/schedules` devuelve solo el vigente. **Recomendación:** incluir `proximaVersion` (`{ vigenteDesde, horasSemanales }` o `null`) para mostrar en la lista «Cambia el 28 de dic. a 40 h por semana» y evitar sorpresas; no bloquea la fase 1.
14. **Dirección por defecto.** Quien tenga guardado `/activos/capacidad` (marcadores, enlaces de ayuda, E2E) pasaría a ver la vista Semanal. **Recomendación:** mantener Semanal como vista por defecto, como pidió el producto, y avisar en el PR y en `changelog.json`; actualizar los E2E de la vista mensual a `?vista=mensual`. Alternativa descartada: dejar la mensual por defecto, que frenaría la adopción de la vista nueva.
15. **Piloto y usuarios de prueba.** Antes de liberar, los usuarios de prueba («Integrante Generico», «Jefe Generico», «Lider Generico») entrarían a la matriz (contrato, sección 11). **Recomendación:** desactivarlos como acción de datos antes del piloto; la matriz no los filtra por nombre.
16. **Indicador de adopción.** El contrato pide medir «semanas en que la matriz se abre antes de autorizar un plan» y «alertas de datos faltantes corregidas». **Recomendación:** registrar la apertura de la vista Semanal (evento de auditoría de lectura o contador en la API); la web no lleva analítica propia.
