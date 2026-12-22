# BL-099 · Cierre con documentos requeridos (entrega A): especificación visual y de interacción

Solo especificación: no hay código de la app en este cambio. Diseña sobre el contrato funcional `docs/design/cierre-solicitante.md`, sección 4 (entrega A), con las decisiones D1 a D12 de la sección 2 ya tomadas. No cambia ninguna regla de negocio: qué documentos exige cada proceso, la unión en proyectos multiproceso, las exclusiones, el estado de cada requisito, el progreso, los bloqueos del cierre, la validación del correo y los permisos los resuelve `apps/api`; la web solo los presenta. Todo dato que el contrato no trae figura en la sección 9.

Alcance (entrega A): pantalla de Administración «Documentos de cierre»; bloque «Documentos de cierre» con checklist y progreso en el panel de cierre; carga de archivo o enlace por requisito; documentos pendientes en «Mi trabajo»; columna, filtro «Sin correo» y edición del correo en Administración > Solicitantes; avisos «Falta el correo del solicitante» en la ficha, en el triage y en el formulario de solicitud. Fuera de alcance: botón «Enviar a aceptación del solicitante», correo, portal público, aceptación y encuesta (entrega B), recordatorios y panel de satisfacción (entrega C). El panel de cierre no muestra ningún indicio de B ni de C.

Ejemplo usado en todas las pantallas (nombres ficticios): proyecto `PRY-0042` «Tablero de ventas regional», proceso principal BI y proceso participante Integraciones. Solicitante: Marta Rojas, del área Comercial. Requisitos que exige (unión, D8): los tres base (Arquitectura, Acta de cierre, Manual técnico), «Plantilla de BI» (propio de BI) y «Contrato de datos» (propio de Integraciones): cinco. Estado: Arquitectura aprobada, Acta de cierre en aprobación, Manual técnico pendiente, Plantilla de BI cargada (sin enviar) y Contrato de datos rechazado: 1 de 5 aprobados.

## Archivos previstos

Nuevos, en `apps/web/src/app/administracion/documentos-cierre/`:

| Archivo | Contenido |
| --- | --- |
| `page.tsx` | Ruta; monta `DocumentosCierreView`. |
| `documentos-cierre-view.tsx` | Vista: encabezado, aviso de solo lectura, «¿Cómo se calcula?», sección base y secciones por proceso. |
| `requisitos-table.tsx` | Tabla de requisitos (la usan la sección base y cada sección de proceso). |
| `exclusiones-base-list.tsx` | Lista de documentos base de un proceso con su interruptor «Se exige». |
| `requisito-form-dialog.tsx` | Diálogo de crear y editar un requisito, con archivo guía. |

Nuevos, en `apps/web/src/app/demanda/solicitudes/[id]/`:

| Archivo | Contenido |
| --- | --- |
| `closure-documents.tsx` | Bloque «Documentos de cierre»: progreso y lista de requisitos. Lo monta `closure-panel.tsx`. |
| `closure-requirement-row.tsx` | Fila de un requisito con su documento y acciones. |
| `closure-upload-dialog.tsx` | Diálogo «Cargar documento» (archivo o enlace). |

Nuevos, en `apps/web/src/app/mi-trabajo/`: `closure-docs-section.tsx` (cola «Documentos de cierre pendientes»).

Nuevos en `apps/web/src/lib/`: `closure-requirements.ts` (funciones sobre el cliente tipado generado, sin tipos copiados a mano) y `closure-requirements-format.ts` (solo presentación: tamaño «2,4 MB», dominio de un enlace, resumen «3 de 5»).

Modificados (cambios aditivos y mínimos):

| Archivo | Cambio |
| --- | --- |
| `app/demanda/solicitudes/[id]/closure-panel.tsx` | Sustituye la fila «Documentación de cierre» de las condiciones y el subbloque «Documentación de cierre» (botón «Cargar documento de cierre» y lista plana) por `<ClosureDocuments />`. El resto del panel (historial, solicitar, aprobar, rechazar, reabrir) no cambia. |
| `components/status-badge.tsx` | Nuevo `kind="closureRequirement"` con los cinco estados del requisito (sección 3.2). |
| `lib/navigation.ts` | Nuevo ítem «Documentos de cierre» en Administración, después de «Solicitantes» (`/administracion/documentos-cierre`, `moduleKey: 'closureRequirements'`, icono `FileCheck2`) y su entrada en `MODULE_LABELS`. |
| `app/mi-trabajo/mi-trabajo-view.tsx`, `app/mi-trabajo/queue-fold.tsx` | Nueva cola plegable `documentos-cierre` (clave de preferencia `miTrabajoDocsCierreAbierto`). |
| `app/administracion/solicitantes/requesters-view.tsx`, `requester-form-dialog.tsx` | Columna «Correo», filtro «Sin correo», aviso de conteo y campo «Correo». |
| `app/demanda/solicitudes/solicitud-form-dialog.tsx` | Aviso bajo el selector de solicitante y marca «Sin correo» en las opciones. |
| `components/request-context-bar.tsx` | Marca «Falta el correo del solicitante» junto al término «Solicitante». La usan la ficha y el triage. |

## 1. Decisiones de diseño

| # | Decisión | Motivo |
| --- | --- | --- |
| 1 | La pantalla de requisitos es una ruta propia de Administración, no una pestaña de Maestras ni de Procesos. | Tiene su propio permiso (solo el jefe define), su propia lista y una lectura útil para líder e integrante. |
| 2 | Una sección base y una sección plegable por proceso, todas en la misma página. | Es la forma en que el jefe razona: «lo que pedimos a todos» y «lo que pide cada proceso». No hay navegación entre pantallas para ver el panorama. |
| 3 | Las exclusiones se editan dentro de la sección del proceso («Se exige» sí o no por documento base), no en un diálogo aparte. | La exclusión es una decisión sobre un proceso. Se ve y se cambia donde se lee. La sección base solo informa en cuántos procesos está excluido. |
| 4 | Sin arrastrar y soltar para ordenar: botones «Subir» y «Bajar» por fila. | Accesible con teclado y táctil, y la lista tiene pocas filas. |
| 5 | Los requisitos no se borran, se desactivan (el contrato no define borrado). | Un requisito desactivado se atenúa y conserva su historial en proyectos ya instantaneados. |
| 6 | Para quien no es jefe de área, las acciones de escritura no se dibujan (no se muestran deshabilitadas) y un aviso fijo explica por qué. | No hay nada que el integrante pueda hacer en esos controles. El 403 de la API sigue siendo la autoridad. |
| 7 | En el panel de cierre, cada requisito es una fila con su estado, su documento y su acción siguiente. Cargar es un diálogo con dos opciones: archivo o enlace. | El usuario piensa «qué me falta», no «qué documento tengo». El requisito es el eje; el documento es su contenido. |
| 8 | Cargar y enviar a aprobación son dos acciones separadas. | Coincide con el flujo documental existente (borrador, pendiente de aprobación) y permite revisar lo cargado antes de enviarlo. |
| 9 | El avance se muestra como barra más el texto «1 de 5 aprobados». | La barra da el panorama; el texto da el dato exacto y es lo que lee un lector de pantalla. |
| 10 | El aviso «Falta el correo del solicitante» es informativo en esta entrega: tono `warning`, nunca bloquea. | Lo exige el contrato (4.1). El bloqueo llega con la entrega B. |
| 11 | Nunca solo color: cada estado lleva etiqueta e icono. | Marca GIBO y WCAG 1.4.1. |

## 2. Pantalla de Administración «Documentos de cierre»

### 2.1 Ruta, título y acceso

- Ruta: `/administracion/documentos-cierre`. Menú: grupo Administración, después de «Solicitantes».
- `h1`: «Documentos de cierre». Descripción: «Documentos que debe entregar cada proyecto antes de pedir su cierre.»
- Pestaña del navegador: «Documentos de cierre».
- Lectura: los tres roles de área (jefe de área, líder de proceso, integrante). Escritura: solo el jefe de área. Si la API responde 403 a la lectura (por ejemplo `ADMIN`), la vista muestra `NoAccessNotice` con el texto estándar. La vista usa `allowedModules.has('closureRequirements')` como filtro cosmético; la API manda.
- Un solo `h1`; cada sección usa `Section` (`h2`) y los subtítulos internos `h3`.

### 2.2 Vista del jefe de área

```
Documentos de cierre
Documentos que debe entregar cada proyecto antes de pedir su cierre.

> ¿Cómo se calcula?

+----------------------------------------------------------------------------------------------+
| Documentos base  [3]                                              [ + Nuevo documento base ]  |
| Se piden a todos los proyectos, salvo donde un proceso los excluya.                           |
|----------------------------------------------------------------------------------------------|
| Orden | Documento        | Instrucciones                | Guía            | Excluido en | Acciones |
|-------+------------------+------------------------------+-----------------+-------------+----------|
| 1     | Arquitectura     | Diagrama de componentes y... | Sin guía        | 0 procesos  | Editar ⋮ |
| 2     | Acta de cierre   | Resultado, lecciones y...    | acta-modelo.docx| 1 proceso   | Editar ⋮ |
| 3     | Manual técnico   | Instalación, operación y...  | Sin guía        | 0 procesos  | Editar ⋮ |
+----------------------------------------------------------------------------------------------+

+----------------------------------------------------------------------------------------------+
| ▸ Procesos                                                                                    |
+----------------------------------------------------------------------------------------------+

+----------------------------------------------------------------------------------------------+
| ▾ BI   [1 propio]  3 base exigidos                                                            |
|   Un proyecto con BI como único proceso pide 4 documentos.                                    |
|                                                                                              |
|   Documentos base en este proceso                                                             |
|   [on ] Arquitectura                                                                          |
|   [on ] Acta de cierre                                                                        |
|   [on ] Manual técnico                                                                        |
|                                                                                              |
|   Documentos propios de BI                                          [ + Documento de BI ]     |
|   | Orden | Documento        | Instrucciones        | Guía            | Estado | Acciones |   |
|   | 1     | Plantilla de BI  | Plantilla .pbix con..| plantilla.pbix  | Activo | Editar ⋮ |   |
+----------------------------------------------------------------------------------------------+
| ▸ Integraciones   [1 propio]  3 base exigidos                                                 |
| ▸ Datos           [0 propios] 2 base exigidos · 1 excluido                                    |
+----------------------------------------------------------------------------------------------+
```

La cuadrícula de arriba es esquemática: la tabla real usa `Table` con `density="compact"` y `scrollLabel`, con las columnas «Instrucciones» y «Guía» ocultas bajo `@4xl` (ver 2.7).

Estructura, de arriba abajo:

1. `PageHeader`.
2. `details` «¿Cómo se calcula?» (2.5).
3. `Section` «Documentos base» con `count` y la acción «Nuevo documento base».
4. `Section` «Procesos» con una `Section` anidada plegable (`collapsible`, cerrada por defecto) por proceso activo, en el orden del maestro de procesos. La descripción de cada sección resume el contenido para que el jefe lo vea sin abrirla: «{n} propios · {m} base exigidos» y, si hay exclusiones, «· {k} excluidos».

Lo que destaca: la sección base (es lo que aplica a todos) y, en cada proceso, los interruptores de los documentos base. Los requisitos desactivados se atenúan (`text-muted-foreground`) y llevan la etiqueta «Inactivo».

### 2.3 Tabla de requisitos

Componente `RequisitosTable` (`requisitos-table.tsx`), usado en la sección base y en cada proceso.

Props: `requirements: readonly ClosureRequirement[]` (tipo del cliente generado), `canEdit: boolean`, `onEdit(req)`, `onMove(req, 'up' | 'down')`, `onToggleActive(req)`, `scopeLabel: string` (para nombres accesibles, «base» o el nombre del proceso).

| Columna | Contenido | Visibilidad |
| --- | --- | --- |
| Orden | Número (1, 2, 3). Con `canEdit`, dos botones de icono «Subir» y «Bajar» (`ChevronUp`, `ChevronDown`) a continuación, 44 × 44 px de área táctil. El primero no tiene «Subir» y el último no tiene «Bajar»: se omiten, no se deshabilitan. | Siempre. |
| Documento | `name` en `font-medium`. Si está inactivo, `StatusBadge kind="active" value="false"` debajo. | Siempre. |
| Instrucciones | `instructions` truncado a dos líneas (`line-clamp-2`) con el texto completo en `title` y accesible dentro del diálogo de edición. Vacío: «Sin instrucciones» en `text-muted-foreground`. | `@4xl` o más. |
| Guía | Si hay archivo: enlace `text-link` con icono `Download` y el nombre del archivo (descarga por URL prefirmada). Si no: «Sin guía». | `@4xl` o más. |
| Excluido en (solo en la sección base) | «{n} procesos» o «Ningún proceso». Con n > 0, el texto es un botón que despliega la lista de procesos (ver abajo). | Siempre. |
| Acciones | `RowActions`: «Editar» en línea (solo `canEdit`); en el menú: «Activar» o «Desactivar». Sin `canEdit`: la columna se omite. | Siempre. |

Para la lista de procesos excluidos no se usa un popover (el proyecto no tiene ese componente): al activar «{n} procesos» se despliega debajo de la fila una línea con los nombres, `aria-expanded` y `aria-controls`. Si n = 0 es solo texto.

Estado vacío (sección de un proceso sin documentos propios): dentro de la sección, sin tarjeta propia: «BI no tiene documentos propios. Sus proyectos piden solo los documentos base.» y, si `canEdit`, el botón de la cabecera «Documento de BI» sigue visible. En la sección base nunca queda vacía en producción (la migración inserta tres); si lo estuviera, `EmptyState` con «No hay documentos base.» y el botón «Nuevo documento base».

### 2.4 Documentos base en un proceso (exclusiones)

Componente `ExclusionesBaseList`. Una lista (`<ul>`) con una fila por documento base activo.

Props: `baseRequirements: readonly ClosureRequirement[]`, `excludedIds: ReadonlySet<string>`, `processName: string`, `canEdit: boolean`, `onToggle(requirementId, required: boolean): Promise<void>`.

Cada fila: `Switch` con etiqueta visible (el nombre del documento) y texto de apoyo a la derecha: «Se exige» o «No se exige en {proceso}». Con `canEdit` falso, no hay interruptor: icono `Check` o `Minus` con las mismas etiquetas, y el texto «Se exige» o «No se exige».

- El interruptor es optimista solo visualmente (`aria-busy` mientras guarda); si la API falla, vuelve a su valor y aparece `toast.error` con el mensaje de la API.
- Nombre accesible: «Arquitectura: se exige en BI».
- Texto de ayuda único bajo el encabezado «Documentos base en este proceso»: «Apaga un documento si BI no debe entregarlo. Un proyecto lo deja de pedir solo si todos los procesos que participan en él lo excluyen.»

### 2.5 «¿Cómo se calcula?»

`details`, cerrado por defecto, como en Capacidad:

> **Documentos base**: se piden a todo proyecto. Un documento base deja de pedirse solo si todos los procesos del proyecto (el principal y los participantes) lo excluyen.
>
> **Documentos propios**: los pide un proceso a los proyectos donde participa, como principal o como participante.
>
> **Proyecto con varios procesos**: pide la unión de los documentos de todos sus procesos, sin repetir.
>
> **Aprobación**: un documento cuenta cuando está aprobado en Documentos. Un proyecto no puede solicitar su cierre mientras falte alguno.
>
> **Los cambios** afectan a los proyectos en ejecución cuando vayan a cerrarse. Los proyectos ya cerrados y los cierres ya solicitados no cambian.

### 2.6 Diálogo «Nuevo documento» y «Editar documento»

`RequisitoFormDialog`, `Dialog` tamaño `md`, con `DialogBody` desplazable.

Props: `open`, `onOpenChange`, `scope: { kind: 'BASE' } | { kind: 'PROCESO'; processId: string; processName: string }`, `editing: ClosureRequirement | null`, `onSubmit(values: RequisitoFormValues, guideFile: File | null, removeGuide: boolean): Promise<void>`, `submitting: boolean`, `error: string | null`.

```
+--------------------------------------------------------+
| Nuevo documento de BI                              [X] |
| Los proyectos de BI lo deberán cargar y aprobar antes  |
| de pedir el cierre.                                    |
|--------------------------------------------------------|
| Los campos con * son obligatorios.                     |
|                                                        |
| Nombre *                                               |
| [ Plantilla de BI                                   ]  |
|                                                        |
| Instrucciones para quien lo carga                      |
| [ Archivo .pbix con el modelo final y los           ]  |
| [ parámetros documentados.                          ]  |
| 62 de 500 caracteres                                   |
|                                                        |
| Archivo guía o plantilla (opcional)                    |
| [ Elegir archivo ]  plantilla.pbix · 1,2 MB  [Quitar]  |
| Hasta 25 MB. PDF, Word, Excel, PowerPoint, imagen, zip.|
|--------------------------------------------------------|
|                          [ Cancelar ]  [ Crear ]       |
+--------------------------------------------------------+
```

| Campo | Obligatorio | Tipo y límite | Mensajes |
| --- | --- | --- | --- |
| Nombre | Sí | Texto, 1 a 120 caracteres, sin espacios al inicio ni al final | Vacío: «Escribe el nombre del documento.» Duplicado en el alcance (error de la API): «Ya existe un documento con ese nombre en este alcance.» junto al campo y sin toast. |
| Instrucciones | No | Texto largo, hasta 500 caracteres, contador visible | Si excede: «Las instrucciones admiten hasta 500 caracteres.» |
| Archivo guía | No | Un archivo; tipos y tamaño máximo los define Maestras (`CIERRE_PARAM`: `TIPOS_ARCHIVO`, `ARCHIVO_MAX_MB`) | Tipo no permitido: «Ese tipo de archivo no está permitido. Usa PDF, Word, Excel, PowerPoint, imagen o zip.» Tamaño: «El archivo supera los {25} MB.» |

- Títulos: «Nuevo documento base», «Nuevo documento de {proceso}», «Editar documento». Botón principal: «Crear» o «Guardar cambios». Secundario: «Cancelar».
- El texto de ayuda del archivo muestra los valores reales cuando la API los entrega; si no, omite las cifras y dice «Se aceptan los tipos y el tamaño configurados en Maestras.»
- Al editar con archivo guía existente, la fila muestra su nombre y «Reemplazar» y «Quitar». «Quitar» no pide confirmación: solo marca la guía para retirarla al guardar, y se puede deshacer antes de guardar con «Conservar».
- El error general de la API (`FormError`) va sobre los botones con `role="alert"`. Foco inicial: campo Nombre; al fallar, el primer campo con error.
- «Desactivar» desde `RowActions` abre `ConfirmDialog` (`tone="default"`): título «¿Desactivar “{nombre}”?», cuerpo «Los proyectos dejarán de pedirlo. Los documentos ya cargados se conservan.», botón «Desactivar». «Activar» no pide confirmación.

### 2.7 Vista de solo lectura (líder e integrante)

```
Documentos de cierre
Documentos que debe entregar cada proyecto antes de pedir su cierre.

(i) Solo el jefe de área define los documentos de cierre. Aquí puedes consultar
    qué se pide a cada proceso.

> ¿Cómo se calcula?

+----------------------------------------------------------------------------+
| Documentos base  [3]                                                        |
| Se piden a todos los proyectos, salvo donde un proceso los excluya.         |
|-----------------------------------------------------------------------------|
| Orden | Documento      | Instrucciones                 | Guía               |
| 1     | Arquitectura   | Diagrama de componentes y...  | Sin guía           |
| 2     | Acta de cierre | Resultado, lecciones y...     | acta-modelo.docx   |
| 3     | Manual técnico | Instalación, operación y...   | Sin guía           |
+----------------------------------------------------------------------------+
```

- `InlineNotice tone="info"` fijo, sin título, sobre las secciones. Texto exacto: «Solo el jefe de área define los documentos de cierre. Aquí puedes consultar qué se pide a cada proceso.»
- Sin botones «Nuevo…», sin «Subir/Bajar», sin columna de acciones, sin interruptores (2.4 describe la variante de lectura).
- El líder y el integrante ven todos los procesos (la lista es de configuración, no de datos de proyectos). Si el contrato restringe la lectura por proceso, la vista muestra lo que la API entregue (punto abierto 1).
- La guía sigue siendo descargable para quien puede leer.

### 2.8 Estados

| Estado | Presentación |
| --- | --- |
| Cargando | `Skeleton` de la sección base (3 filas) y de 3 secciones de proceso. Sin texto. |
| Error de carga | `ErrorState` con título «No fue posible cargar los documentos de cierre.» y botón «Reintentar». |
| Sin acceso | `NoAccessNotice` con `NO_ACCESS_COPY`. |
| Guardando | El botón del diálogo con `loading`; en una fila, el interruptor o el botón con `aria-busy`. Los controles de esa fila no se pueden activar de nuevo. |
| Éxito | `toast.success`: «Documento creado.», «Documento actualizado.», «Documento desactivado.», «Documento activado.», «Orden actualizado.», «{Documento} ya no se exige en {proceso}.», «{Documento} se exige en {proceso}.» |
| Fallo de escritura | `toast.error` con el mensaje de la API. Si es 403: «Solo el jefe de área puede cambiar los documentos de cierre.» |

### 2.9 Accesibilidad

- Cada tabla con `scrollLabel` («Documentos base», «Documentos de BI»).
- Cada sección plegable es un botón con `aria-expanded`, y el título es un `h2` o `h3` real (lo resuelve `Section`).
- «Subir» y «Bajar» llevan nombre accesible con el documento y la posición: «Subir Manual técnico (posición 3)». Tras mover, el foco permanece en el botón equivalente de la fila en su nueva posición, y se anuncia en la región `aria-live="polite"`: «Manual técnico ahora en la posición 2.»
- El `Switch` se anuncia con su estado («activado» o «desactivado») y el nombre de 2.4.
- Los textos «Inactivo», «Sin guía» y «Sin instrucciones» van como texto, no como color.
- Foco visible con `--ring` en todo control. Áreas táctiles de 44 × 44 px en móvil.

### 2.10 Móvil (375 px)

- Las tablas pasan a `DataCardList`: una tarjeta por requisito con el nombre, las instrucciones en dos líneas, la guía y las acciones al pie («Subir», «Bajar», «Editar», menú). Los botones ocupan al menos 44 px de alto.
- Las secciones por proceso siguen plegables; la descripción resumen se parte en dos líneas.
- El diálogo ocupa casi toda la pantalla (`max-h` con `DialogBody` desplazable) y los botones se apilan, con el principal arriba.
- Sin desplazamiento horizontal de la página.

## 3. Bloque «Documentos de cierre» en el panel de cierre

### 3.1 Ubicación y estructura

Dentro de `ClosurePanel`, en la tarjeta existente, debajo de la lista de condiciones y encima del aviso de cierre pendiente. Sustituye al subbloque «Documentación de cierre» actual. La fila de condiciones «Documentación de cierre: …» pasa a: «Documentos de cierre: {n} de {m} aprobados» (con `CircleCheck` cuando n = m y m > 0, o `CircleDashed` si no). Si m = 0: «Documentos de cierre: este proyecto no exige ninguno» con `CircleCheck`.

```
Cierre del proyecto                                              [PRY-0042] [En ejecución]
+--------------------------------------------------------------------------------------+
| (✓) Tareas terminadas: 12 de 12                                                       |
| (○) Documentos de cierre: 1 de 5 aprobados                                            |
|                                                                                      |
| Documentos de cierre                                                                  |
| 1 de 5 aprobados                                                                      |
| [███████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░] |
|                                                                                      |
| (✓) Arquitectura                                                    [Aprobado]        |
|     arquitectura-tablero.pdf · 2,4 MB · v1 · Carga: Ana Pérez, 12 mar 2027           |
|                                                                                      |
| (◔) Acta de cierre                                           [En aprobación]          |
|     acta-cierre.docx · 180 KB · v1 · Carga: Ana Pérez, 14 mar 2027                    |
|                                                                                      |
| (○) Manual técnico                                                  [Pendiente]       |
|     Instalación, operación y soporte del tablero.                                     |
|     Aún no se carga.                          [ Cargar archivo ]  [ Agregar enlace ]  |
|                                                                                      |
| (↑) Plantilla de BI                                                    [Cargado]      |
|     plantilla-ventas.pbix · 5,1 MB · v1 · Carga: Luis Mora, 15 mar 2027              |
|     Archivo guía: plantilla-base.pbix                                                 |
|                       [ Reemplazar ]  [ Enviar a aprobación ]                         |
|                                                                                      |
| (✕) Contrato de datos                                                [Rechazado]      |
|     contrato-datos.pdf · 640 KB · v1 · Carga: Luis Mora, 13 mar 2027                  |
|     Motivo del rechazo: Falta la firma del responsable de datos.                      |
|                       [ Cargar versión nueva ]  [ Enviar a aprobación ]               |
|                                                                                      |
| Tareas y documentos listos para solicitar el cierre, o:                               |
| Falta aprobar: Acta de cierre, Manual técnico, Plantilla de BI, Contrato de datos.    |
|                                                                                      |
| [ Solicitar cierre ]  (no disponible)                                                 |
+--------------------------------------------------------------------------------------+
```

El bloque de abajo («Solicitar cierre» y su motivo) es el existente: el motivo deshabilitado ya lo pinta `DisabledReason` con `status.blockers`, que ahora nombra qué falta («Falta aprobar: Manual técnico»). El diseño no agrega texto propio ahí.

### 3.2 Estados del requisito

`StatusBadge kind="closureRequirement"`. Etiquetas, tono, icono y significado:

| Valor | Etiqueta | Tono | Icono (`lucide-react`) | Significado |
| --- | --- | --- | --- | --- |
| `PENDIENTE` | Pendiente | neutral | `CircleDashed` | No hay documento activo. |
| `CARGADO` | Cargado | info | `Upload` | Hay un documento en borrador, sin enviar a aprobación. |
| `EN_APROBACION` | En aprobación | warning | `Clock` | Enviado, espera la decisión del jefe de área. |
| `RECHAZADO` | Rechazado | destructive | `CircleX` | El jefe lo rechazó; hay que cargar otra versión y reenviarlo. |
| `APROBADO` | Aprobado | success | `CircleCheck` | Vigente. Cubre el requisito. |

El badge reutiliza las clases de tono de `StatusBadge` ya medidas (`bg-*-subtle` con `text-*`); la implementación mide y registra el contraste de `neutral`, `info`, `warning`, `destructive` y `success` en claro y en oscuro, sin inventar combinaciones nuevas. El icono de la fila (círculo a la izquierda del nombre) repite el estado con el mismo icono del badge, de 16 px, `aria-hidden`.

### 3.3 Encabezado y progreso

- Subtítulo `h3`: «Documentos de cierre».
- Debajo, el texto «{n} de {m} aprobados» (`text-sm`, `font-medium`) y la barra de progreso, ancho completo, alto 8 px, `rounded-full`, relleno `bg-success` y pista `bg-muted`. Si n = m, relleno `bg-success` y a la derecha `CircleCheck` más «Completo».
- Componente `TaskProgressBar` si admite un valor 0 a 100 y un tono (`done`); si no, una barra propia mínima en `closure-documents.tsx` con `role="progressbar"`, `aria-valuenow={n}`, `aria-valuemin={0}`, `aria-valuemax={m}` y `aria-valuetext="{n} de {m} documentos aprobados"`. Validar contra el código cuál aplica (punto abierto 6).
- Con m = 0: no se pinta la barra y el texto es «Este proyecto no exige documentos de cierre.»

### 3.4 Fila de requisito

Componente `ClosureRequirementRow`.

Props: `requirement: ClosureChecklistItem` (nombre, `instructions`, `guideFileName`, `status`, `document` con título, tipo `ARCHIVO` o `ENLACE`, nombre del archivo, tamaño, URL, versión, autor y fecha, `reviewReason`), `canAct: boolean` (puede cargar y enviar), `closed: boolean`, `busy: boolean`, `onUpload(req, mode: 'ARCHIVO' | 'ENLACE')`, `onSubmit(req)`, `onDownload(req)`, `onDownloadGuide(req)`.

Contenido, de arriba abajo, dentro de un `li` con `rounded-md border` (como las filas actuales) y `p-3`:

1. Línea 1: icono de estado, nombre del requisito en `font-medium` y, a la derecha, el `StatusBadge`.
2. Línea 2 (si hay documento): enlace al documento con icono (`FileText` para archivo, `Link2` para enlace) y su nombre. Archivo: nombre del archivo, tamaño, «v{n}»; enlace: el dominio (`ejemplo.com`), «v{n}». Luego «Carga: {persona}, {fecha}» en `text-meta text-muted-foreground`. El enlace de archivo descarga (URL prefirmada de corta vida, abre en pestaña nueva con `rel="noopener noreferrer"`); el de enlace externo abre en pestaña nueva y lleva el texto accesible «(abre en una pestaña nueva)». Un acceso adicional «Ver en Documentos» lleva a `/activos/documentos?documentId={id}` como hoy.
3. Línea 2 (sin documento): `instructions` si existen; si no, nada. Más «Aún no se carga.» en `text-muted-foreground`.
4. Archivo guía (si existe): «Archivo guía: {nombre}» con icono `Download` y enlace `text-link`.
5. Rechazado: «Motivo del rechazo: {motivo}» con `text-destructive` e icono; es texto con prefijo, no solo color.
6. Acciones (alineadas a la derecha en escritorio; en una columna a ancho completo en móvil), según el estado y solo si `canAct` y no `closed`:

| Estado | Acciones |
| --- | --- |
| Pendiente | «Cargar archivo» (botón principal pequeño) y «Agregar enlace» (outline). |
| Cargado | «Enviar a aprobación» (principal pequeño) y «Reemplazar» (outline; abre el diálogo para cargar otra versión). |
| En aprobación | Ninguna. Texto «Espera la decisión del jefe de área.» |
| Rechazado | «Cargar versión nueva» (outline) y «Enviar a aprobación» (principal). |
| Aprobado | Ninguna. |

- «Enviar a aprobación» llama a la acción documental existente, con `toast.success`: «Documento enviado a aprobación.»
- Una fila sin acciones por rol o por estado no deja huecos: el pie de la fila se omite.
- Con el proyecto cerrado, el bloque queda en solo lectura, sin acciones, y la barra completa.

### 3.5 Aviso de regla anterior (D7)

Si la API indica que el cierre ya solicitado se evalúa con la regla anterior, en lugar de la barra y las filas se muestra el listado actual de documentos (título, `StatusBadge kind="document"`, motivo) y un `InlineNotice tone="info"`:

> Este cierre se solicitó antes del cambio de reglas. Se evalúa con la regla anterior: basta un documento de cierre aprobado.

Sin título. El bloque no ofrece «Cargar archivo» ni «Agregar enlace» en ese caso. Depende de un indicador de la API (punto abierto 4).

### 3.6 Documentos de cierre históricos

Los documentos de la categoría «Cierre de proyecto» que no estén ligados a un requisito (creados antes de la entrega) se agrupan en un `details` «Otros documentos de cierre ({n})» al final del bloque, cerrado por defecto, con su título, su `StatusBadge kind="document"` y el enlace a Documentos. No cuentan para el progreso. Si n = 0, no se dibuja.

### 3.7 Estados del bloque

| Estado | Presentación |
| --- | --- |
| Cargando | El esqueleto actual del panel (`Skeleton`). |
| Error | El `InlineNotice tone="warning"` actual del panel con el mensaje de la API. |
| Sin requisitos | Texto de 3.3. |
| Proyecto cerrado | Barra completa, filas sin acciones; el `InlineNotice` «Proyecto cerrado» existente sigue arriba. |
| Acción en curso | Los botones de esa fila deshabilitados con `loading` en el pulsado; el resto de filas siguen activas. |
| Fallo de una acción | `toast.error` con el mensaje de la API; la fila conserva su estado. |

### 3.8 Diálogo «Cargar documento» (archivo o enlace)

`ClosureUploadDialog`, `Dialog` tamaño `md`.

Props: `open`, `onOpenChange`, `requirement: { id, name, instructions, guideFileName }`, `initialMode: 'ARCHIVO' | 'ENLACE'`, `replacing: boolean`, `onSubmit(input: { mode: 'ARCHIVO'; file: File } | { mode: 'ENLACE'; url: string }): Promise<void>`, `submitting: boolean`, `error: string | null`, `limits: { maxMb?: number; allowedTypes?: readonly string[] }`.

```
+--------------------------------------------------------+
| Cargar documento: Manual técnico                   [X] |
| Instalación, operación y soporte del tablero.          |
|--------------------------------------------------------|
| Los campos con * son obligatorios.                     |
|                                                        |
| ¿Qué vas a cargar? *                                   |
| [ (•) Archivo ]  [ ( ) Enlace ]                        |
|                                                        |
| Archivo *                                              |
| +----------------------------------------------------+ |
| |  [ Elegir archivo ]  o suéltalo aquí               | |
| |  manual-tecnico.pdf · 3,1 MB            [ Quitar ] | |
| +----------------------------------------------------+ |
| Hasta 25 MB. PDF, Word, Excel, PowerPoint, imagen, zip.|
|                                                        |
|--------------------------------------------------------|
|                         [ Cancelar ]  [ Cargar ]       |
+--------------------------------------------------------+
```

Con la opción «Enlace»:

```
| Enlace *                                               |
| [ https://                                          ]  |
| Debe empezar por http:// o https://.                   |
```

| Campo | Obligatorio | Tipo y límite | Mensajes |
| --- | --- | --- | --- |
| ¿Qué vas a cargar? | Sí | `SegmentedRadio` con «Archivo» y «Enlace»; valor inicial el botón que abrió el diálogo | — |
| Archivo | Sí, si es «Archivo» | Un archivo; tipos y tamaño según `CIERRE_PARAM` | Vacío al cargar: «Elige un archivo.» Tipo: «Ese tipo de archivo no está permitido. Usa PDF, Word, Excel, PowerPoint, imagen o zip.» Tamaño: «El archivo supera los {25} MB.» |
| Enlace | Sí, si es «Enlace» | URL `http` o `https`, hasta 2000 caracteres | Vacío: «Escribe el enlace.» Inválido: «Escribe un enlace que empiece por http:// o https://.» |

- Título: «Cargar documento: {requisito}». Con `replacing`: «Cargar versión nueva: {requisito}», y la descripción añade la frase «Se guardará como una versión nueva y tendrás que enviarla otra vez a aprobación.»
- Botón principal: «Cargar» (en `replacing`: «Cargar versión»). Secundario: «Cancelar».
- La zona de archivo es un botón «Elegir archivo» con `input type="file"` y una zona de soltar; el arrastre es una ayuda, no el único camino. El `accept` se arma con los tipos permitidos.
- Al cargar bien: el diálogo se cierra, `toast.success` «Documento cargado. Envíalo a aprobación cuando esté listo.» y el foco vuelve al botón «Enviar a aprobación» de esa fila.
- Fallo (red o API): `FormError` con `role="alert"` sobre los botones, el diálogo sigue abierto con la selección intacta.
- Mientras sube: botón `loading`, el diálogo no se cierra con `Esc` ni con clic fuera, y el texto «Cargando el archivo…» en la zona (`aria-live="polite"`).

### 3.9 Accesibilidad

- La lista de requisitos es `<ul aria-label="Documentos de cierre requeridos">`. Cada `li` es una unidad: el nombre, el estado en texto y la acción están en el mismo elemento.
- El icono de estado va `aria-hidden`; el badge ya dice el estado en texto. Los botones de cada fila llevan nombre completo: «Cargar archivo para Manual técnico», «Agregar enlace para Manual técnico», «Enviar a aprobación Plantilla de BI», «Cargar versión nueva de Contrato de datos».
- Cambios de estado tras cada acción se anuncian en una región `aria-live="polite"` única del bloque: «Plantilla de BI enviada a aprobación. 1 de 5 aprobados.»
- Barra de progreso: ver 3.3. El texto «n de m aprobados» es visible y el `aria-valuetext` coincide.
- Foco: al abrir el diálogo, en el control «Archivo» o «Enlace» según el modo; al cerrar, de vuelta al botón que lo abrió (o al «Enviar a aprobación» tras cargar).
- Los enlaces que abren pestaña nueva lo dicen en texto oculto (`sr-only`).
- Contraste: texto normal 4,5:1, texto grande y bordes de controles 3:1, en claro y oscuro; se miden, no se estiman. El `text-destructive` del motivo se mide sobre `bg-card` en los dos temas.

### 3.10 Móvil (375 px)

- La fila apila: icono y nombre, badge debajo del nombre, datos del documento, y acciones en columna a ancho completo (alto mínimo 44 px, el principal arriba).
- El nombre del archivo se parte (`break-all`) en vez de truncar; el dominio del enlace igual.
- El diálogo ocupa casi toda la pantalla y sus botones se apilan.
- La barra de progreso mantiene el ancho completo; el texto «n de m aprobados» queda encima.

## 4. Documentos de cierre en «Mi trabajo»

### 4.1 Ubicación

Nueva cola plegable `QueueFold` con `foldKey="documentos-cierre"`, título «Documentos de cierre pendientes», entre «Por aprobar» y «Actividades recurrentes». `hideWhenEmpty`: si no hay pendientes para la persona, la cola no aparece. Cerrada por defecto, como las demás colas; recuerda su estado (`miTrabajoDocsCierreAbierto`). El contador (`count`) es el número de documentos pendientes (no de proyectos).

Quién la ve: cada persona ve los documentos pendientes de los procesos en que trabaja, de proyectos en ejecución cuyas tareas están todas terminadas o en curso. El cálculo es de la API; la web solo lista lo que llega.

### 4.2 Pantalla

```
Por aprobar [2]  ▸
▾ Documentos de cierre pendientes [3]
  +--------------------------------------------------------------------------------+
  | PRY-0042  Tablero de ventas regional                    1 de 5 aprobados       |
  |   (○) Manual técnico                                    [Pendiente]            |
  |   (↑) Plantilla de BI                                   [Cargado]              |
  |   (✕) Contrato de datos                                 [Rechazado]            |
  |                                                          [ Abrir cierre ]       |
  +--------------------------------------------------------------------------------+
  | PRY-0057  Integración de facturación                    4 de 4 · falta enviar   |
  |   (○) Contrato de datos                                 [Pendiente]            |
  |                                                          [ Abrir cierre ]       |
  +--------------------------------------------------------------------------------+
Actividades recurrentes [1]  ▸
```

Componente `ClosureDocsSection` (`closure-docs-section.tsx`).

Props: `onTotalChange(total: number): void`, `announce(message: string): void` (misma firma que `RecurringSection` y `CommitmentsSection`).

- Una tarjeta por proyecto (`rounded-xl`, `bg-card`, `shadow-card` como en las otras colas), con `IdChip` (forma completa: la cola mezcla proyectos) y el título como enlace `text-link` a la ficha en la sección de cierre (`/demanda/solicitudes/{id}#cierre`).
- Dentro, una fila por documento que a la persona le falta, con icono, nombre y `StatusBadge kind="closureRequirement"`. Solo se listan los requisitos que no están en «Aprobado» ni en «En aprobación» (esos no necesitan acción de quien carga). Un requisito «Rechazado» se lista siempre y primero.
- A la derecha del título del proyecto, el texto de progreso «{n} de {m} aprobados».
- Botón «Abrir cierre» (outline, tamaño pequeño) al pie de la tarjeta, con nombre accesible «Abrir cierre de PRY-0042».
- Hasta 5 proyectos; si hay más, botón «Ver {k} más» que despliega el resto en la misma lista. Orden: proyectos con rechazados primero, luego por menor avance.
- Estados: cargando (3 `Skeleton`), error (`InlineNotice tone="warning"` con «No fue posible cargar tus documentos pendientes.» y botón «Reintentar»), vacío (la cola no se dibuja).

### 4.3 Notificación

La notificación agrupada `CLOSURE_DOCS_PENDING` aparece en la campana con el texto: «Faltan documentos de cierre en {PRY-0042}: {n} pendientes.» y enlaza a la ficha en el bloque de cierre. No tiene diseño propio más allá de las notificaciones existentes.

### 4.4 Accesibilidad y móvil

- La cola es una región con el encabezado del `QueueFold`; cada proyecto, una lista con `aria-label="Documentos pendientes de PRY-0042"`.
- Los cambios de conteo se anuncian por `announce` («3 documentos de cierre pendientes»).
- Móvil: el progreso pasa debajo del título; «Abrir cierre» ocupa el ancho completo; las filas de documentos apilan nombre y badge.

## 5. Administración > Solicitantes: columna «Correo», filtro «Sin correo» y edición

### 5.1 Pantalla

```
Solicitantes
...
(!) 14 solicitantes no tienen correo. El cierre con aceptación del solicitante lo necesitará.
    Agrega el correo de cada uno con «Agregar correo».

[ Buscar... ]   [ ] Sin correo (14)                                  [ + Nuevo solicitante ]

+-----------------------------------------------------------------------------------------+
| Nombre         | Correo                          | Área        | Estado  | Acciones       |
|----------------+---------------------------------+-------------+---------+----------------|
| Marta Rojas    | marta.rojas@empresa.com         | Comercial   | Activo  | Editar ⋮       |
| Pedro Salas    | (!) Sin correo                  | Finanzas    | Activo  | Agregar correo ⋮|
| Lucía Vera     | lucia.vera@empresa.com          | Operaciones | Inactivo| Editar ⋮       |
+-----------------------------------------------------------------------------------------+
Mostrando 1 a 25 de 61 solicitantes
```

- Columna «Correo» entre «Nombre» y «Área», siempre visible (el correo es el dato que esta entrega pide completar). «Área» sigue oculta bajo `@4xl`. El correo se muestra completo, sin truncar (`break-all`, `min-w-48`), en texto normal (no en monoespaciada).
- Sin correo: `Badge variant="warning"` con icono `MailWarning` y el texto «Sin correo». Nunca una celda vacía.
- Acción en línea: para quien no tiene correo, «Agregar correo» sustituye a «Editar» como acción en línea (abre el mismo diálogo con el foco en «Correo»). Quien tiene correo conserva «Editar». «Inactivar» y «Activar» siguen en el menú.
- El filtro «Sin correo» es una casilla (`Checkbox` con etiqueta visible) en la `Toolbar`, con el conteo «(14)». Marcado: la tabla muestra solo los solicitantes sin correo, con la paginación y el contador de resultados existentes. El estado del filtro se refleja en la URL (`?sinCorreo=1`) para que se pueda compartir. El filtro actúa sobre la lista cargada (la tabla ya pagina en cliente).
- Aviso de conteo: `InlineNotice tone="warning"` sobre la barra de herramientas, sin título, solo si hay al menos uno. Texto exacto: «{n} solicitantes no tienen correo. El cierre con aceptación del solicitante lo necesitará. Agrega el correo de cada uno con «Agregar correo».» En singular: «1 solicitante no tiene correo. …». Al llegar a cero el aviso desaparece y se anuncia «Todos los solicitantes tienen correo.» en `aria-live`. El aviso incluye el botón de texto «Ver solo los que faltan» que marca el filtro.
- Solo los solicitantes activos cuentan para el aviso; los inactivos sin correo se listan con el filtro pero no suman al aviso. (Punto abierto 2.)
- Sin resultados con el filtro marcado y ninguno pendiente: el estado vacío de la tabla dice «Todos los solicitantes tienen correo.» con el icono `CircleCheck`.

### 5.2 Campo «Correo» en el diálogo

Se añade al `RequesterFormDialog`, entre «Nombre» y «Área».

| Campo | Obligatorio | Tipo y límite | Mensajes |
| --- | --- | --- | --- |
| Correo | Sí | `Input type="email"`, `autoComplete="off"`, `inputMode="email"`, hasta 254 caracteres. Se recortan los espacios y se muestra en minúsculas al salir del campo (la API normaliza). | Vacío: «Escribe el correo del solicitante.» Inválido: «Escribe un correo válido, por ejemplo nombre@empresa.com.» |

- Etiqueta: «Correo». Marcador de posición: «nombre@empresa.com». Ayuda bajo el campo: «Aquí llegará el correo de cierre de los proyectos de este solicitante.»
- Al editar un solicitante sin correo, sobre el campo aparece `InlineNotice tone="warning"` sin título: «Este solicitante todavía no tiene correo.» y el foco inicial va al campo «Correo».
- La validación en el cliente solo previene viajes inútiles; la API valida y su mensaje (400) se muestra en el campo con `aria-describedby` y `role="alert"` en el `FormError`.
- Se conserva el tratamiento actual del nombre duplicado.
- Activar o inactivar desde el menú no abre el diálogo ni pide el correo (punto abierto 3).
- Éxito: «Solicitante creado.» o «Solicitante actualizado.» Sin cambios en el resto de mensajes.

### 5.3 Accesibilidad y móvil

- La casilla «Sin correo» tiene etiqueta visible. El conteo es parte de la etiqueta («Sin correo, 14»).
- El badge «Sin correo» lleva texto, no solo color ni solo icono.
- La tabla conserva `scrollLabel="Tabla de solicitantes"`. En móvil, el correo se parte (`break-all`) y «Área» queda oculta; la columna de acciones mantiene el área táctil de 44 px.
- El aviso `InlineNotice` es texto en flujo: no roba el foco.

## 6. Avisos «Falta el correo del solicitante»

### 6.1 Ficha de la solicitud y triage

Ambas vistas muestran el solicitante a través de `RequestContextBar` (`{ term: 'Solicitante', value: request.requesterName }`). Se añade, a continuación del nombre, una marca en línea:

```
Solicitante   Pedro Salas  (!) Falta el correo del solicitante
```

- Marca: `Badge variant="warning"` con icono `MailWarning` y el texto exacto «Falta el correo del solicitante». Es texto en un elemento visible, no solo un icono con tooltip.
- Para quien puede editar solicitantes (jefe de área y `ADMIN`), la marca incluye el enlace de texto «Agregar correo», que lleva a `/administracion/solicitantes?sinCorreo=1`. Para los demás roles, solo el texto.
- Triage: además de la marca, sobre el formulario de triage un `InlineNotice tone="warning"` con título «Falta el correo del solicitante» y cuerpo «Pedir el cierre del proyecto con aceptación del solicitante necesitará su correo. Puedes seguir con el triage; pídele a un jefe de área que lo agregue.» No bloquea ningún botón ni cambia la validación del formulario. Al agregarse el correo, el aviso desaparece sin recargar la página completa (se refresca la solicitud).
- En la ficha no hay `InlineNotice` aparte: solo la marca de `RequestContextBar`. La ficha ya es densa; el aviso fuerte vive donde se puede actuar.

### 6.2 Formulario de solicitud (crear y editar)

Bajo el selector de solicitante en `SolicitudFormDialog`:

```
Solicitante *
[ Pedro Salas · Finanzas                                  v ]
¿No está? Crear solicitante
(!) Falta el correo del solicitante
    Sin correo no se podrá enviar el cierre del proyecto. Pídele a un jefe de área que
    lo agregue en Administración → Solicitantes.
```

- `InlineNotice tone="warning"` con título «Falta el correo del solicitante» y el cuerpo anterior, visible apenas se elige un solicitante sin correo y oculto si se elige otro. El mensaje de ayuda actual («El área se asigna automáticamente según el solicitante.») se conserva sobre el aviso.
- En la lista desplegable, las opciones sin correo llevan al final el texto «· Sin correo» (en `text-muted-foreground`, visible y leído por el lector de pantalla).
- Para quien puede editar solicitantes, el aviso incluye el botón «Agregar correo», que abre `RequesterFormDialog` en modo edición sobre ese solicitante sin salir del formulario; al guardar, el aviso desaparece y el selector se actualiza (reusa la devolución de llamada que ya existe al crear un solicitante).
- El aviso no impide guardar la solicitud.
- Al crear un solicitante desde el formulario («¿No está? Crear solicitante»), el diálogo ya exige el correo (sección 5.2).

### 6.3 Accesibilidad

- El `InlineNotice` de triage y del formulario tiene `role="status"`: se anuncia al aparecer sin interrumpir.
- La marca de la ficha es texto en el flujo de lectura, justo después del nombre.
- «Agregar correo» es un enlace o un botón con nombre completo «Agregar correo de Pedro Salas».

## 7. Tokens y componentes

Solo tokens semánticos: `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `text-link`, `bg-primary`, `bg-success`, `bg-success-subtle`, `bg-info-subtle`, `bg-warning-subtle`, `text-warning`, `text-destructive`, `border-*-border`. Sombra `shadow-card` en las tarjetas nuevas y radio `rounded-xl`. Ningún color de paleta cruda.

| Elemento | Componente | Notas |
| --- | --- | --- |
| Estado de un requisito | `StatusBadge kind="closureRequirement"` (nuevo) | Cinco estados de 3.2. |
| Estado de un documento (historial) | `StatusBadge kind="document"` | Sin cambios. |
| Activo o inactivo | `StatusBadge kind="active"` | Sin cambios. |
| Avisos | `InlineNotice` con `tone` `info`, `warning` | Sin título salvo los de 6. |
| Aviso de correo faltante en línea | `Badge variant="warning"` + `MailWarning` | Texto siempre visible. |
| Secciones | `Section` (con `collapsible` y `count`) | Admin: base y procesos. |
| Tablas | `Table` con `density="compact"` y `scrollLabel` | Móvil: `DataCardList`. |
| Acciones de fila | `RowActions` y `RowActionsCell` | Como Solicitantes. |
| Campos | `Field`, `FormError`, `RequiredHint` | Como el resto de diálogos. |
| Confirmaciones | `ConfirmDialog` | Solo «Desactivar». |
| Selección archivo o enlace | `SegmentedRadio` | |
| Interruptor de exclusión | `Switch` con `Label` visible | |
| Progreso | `TaskProgressBar` o barra propia | Ver 3.3. |
| Cola en Mi trabajo | `QueueFold` | Clave nueva. |
| IDs de solicitud | `IdChip` | Forma completa en Mi trabajo, corta donde el proyecto ya está a la vista. |

Iconos (`lucide-react`): `FileCheck2` (menú), `CircleDashed`, `Upload`, `Clock`, `CircleX`, `CircleCheck`, `FileText`, `Link2`, `Download`, `ChevronUp`, `ChevronDown`, `MailWarning`, `Check`, `Minus`. Todos `aria-hidden` y con texto al lado.

## 8. Criterios visuales de aceptación

1. En `/administracion/documentos-cierre`, el jefe de área ve los controles de escritura; el líder y el integrante ven el aviso «Solo el jefe de área define los documentos de cierre. Aquí puedes consultar qué se pide a cada proceso.» y ningún botón de escritura, interruptor ni columna de acciones.
2. La sección «Documentos base» muestra los tres documentos iniciales y, en cada proceso, los interruptores de los base y su tabla de documentos propios.
3. Un cambio de interruptor, de orden o de estado activo se refleja al instante y se anuncia en `aria-live`; si la API falla, la fila vuelve a su valor y aparece el error.
4. El diálogo de requisito muestra los límites reales de archivo cuando la API los da, y mensajes en español con tildes para cada error de 2.6.
5. El bloque «Documentos de cierre» del proyecto de ejemplo muestra «1 de 5 aprobados», cinco filas con su estado en texto e icono, y la barra al 20 %.
6. Cada estado de 3.2 se distingue sin color (etiqueta e icono distintos).
7. Una fila «Pendiente» ofrece «Cargar archivo» y «Agregar enlace»; una «Cargado», «Enviar a aprobación» y «Reemplazar»; una «Rechazada», el motivo y «Cargar versión nueva» con «Enviar a aprobación»; «En aprobación» y «Aprobado» no ofrecen acciones.
8. El motivo del bloqueo de «Solicitar cierre» nombra el documento que falta («Falta aprobar: Manual técnico»), tomado de la API.
9. Con un cierre ya solicitado antes del despliegue, aparece el aviso de regla anterior y no hay controles de carga.
10. «Mi trabajo» muestra la cola «Documentos de cierre pendientes» solo si hay pendientes, con el contador, el progreso por proyecto y el botón «Abrir cierre».
11. En Solicitantes, un solicitante sin correo muestra el badge «Sin correo», la acción en línea «Agregar correo» y entra en el filtro «Sin correo»; el aviso de conteo desaparece al llegar a cero.
12. El campo «Correo» rechaza vacío y formato inválido con los mensajes de 5.2, y muestra el error de la API (400) junto al campo.
13. «Falta el correo del solicitante» aparece en la ficha, en el triage y en el formulario de solicitud cuando el solicitante no tiene correo, no bloquea ninguna acción y desaparece al agregarlo.
14. Los cinco tonos del badge de requisito cumplen 4,5:1 en claro y oscuro (medidos), y los bordes de controles 3:1.
15. A 375 px no hay desplazamiento horizontal de la página; los botones tienen un alto mínimo de 44 px; las tablas pasan a tarjetas.
16. Todo el flujo se opera con teclado, con foco visible, y axe no reporta violaciones serias en claro ni oscuro.
17. Ningún color de paleta cruda; solo tokens semánticos.

## 9. Datos que la API debe entregar (no están en el contrato)

Cada uno depende del contrato definitivo de `apps/api` y se valida contra el código antes de implementar. La web no calcula nada de esto.

- Requisito del proyecto: estado de la lista de 3.2, documento (tipo, nombre, tamaño, URL o URL prefirmada, versión, autor, fecha, motivo de rechazo), `guideFileName` y URL de descarga de la guía.
- Progreso: `approved` y `total` del proyecto.
- Indicador de que el cierre se evalúa con la regla anterior (D7).
- Indicador de que quien consulta puede cargar y enviar (`canUpload`) por requisito o para todo el panel.
- `requesterHasEmail` (booleano) en el DTO de la solicitud y en el de triage, para los avisos de 6. El correo completo solo viaja en la API de Solicitantes.
- Para Mi trabajo: lista de proyectos con sus requisitos pendientes (estado y progreso).
- Para la pantalla de Administración: requisitos base y por proceso, exclusiones por proceso y los límites de archivo (`ARCHIVO_MAX_MB`, `TIPOS_ARCHIVO`).

## 10. Puntos abiertos

| # | Pregunta | Recomendación del diseñador |
| --- | --- | --- |
| 1 | ¿Un líder o integrante ve todos los procesos o solo los suyos en la pantalla «Documentos de cierre»? | Todos. Es configuración, no datos de proyectos, y a un líder le sirve saber qué pide el proceso con el que colabora. Si el contrato dice otra cosa, se muestra lo que entregue la API. |
| 2 | ¿El aviso de conteo en Solicitantes cuenta los inactivos sin correo? | No. Solo los activos; los inactivos aparecen con el filtro. Así el aviso llega a cero con el trabajo real. |
| 3 | ¿Activar o inactivar un solicitante sin correo debe pedir el correo? | No. Inactivar no debe depender de un dato que no tiene. La API no debe exigir el correo en un cambio solo de estado; si lo hace hoy, hay que ajustarlo (contradiría la intención de 4.1). |
| 4 | ¿Cómo sabe la web que un cierre usa la regla anterior? | Un campo explícito de la API (`rule: 'ANTERIOR' \| 'NUEVA'`). La web no lo deduce comparando fechas. |
| 5 | ¿Quién ve las acciones de cargar y enviar a aprobación en el panel? | La API entrega `canUpload` y `canSubmit`; la web los usa. Mientras no existan, se usa la regla actual del panel (`isManager`) y los errores 403 de la API se muestran con `toast.error`. |
| 6 | ¿Barra de progreso: `TaskProgressBar` o una propia? | Reutilizar `TaskProgressBar` si admite valor, tono `done` y `aria-valuetext`. Si no, una barra mínima propia; no se modifica `TaskProgressBar` para no tocar su uso actual. |
| 7 | ¿Cargar y enviar a aprobación en un solo paso? | Dos pasos, como en 3.4: así se revisa lo cargado antes de enviarlo. Si el uso muestra que se olvida enviar, se añade una casilla «Enviar a aprobación al cargar» (desmarcada) en una iteración posterior. |
| 8 | ¿La cola de Mi trabajo debe estar abierta por defecto? | No: cerrada, como las demás colas. El contador en el encabezado y la notificación `CLOSURE_DOCS_PENDING` ya avisan. |
| 9 | ¿Cómo se ordena un documento propio frente a los base en el checklist del proyecto? | Primero los base, en su orden; después los propios del proceso principal y luego los de los participantes, cada grupo en su orden. Es un orden de presentación; la API entrega la lista ya ordenada. |
| 10 | ¿Las secciones de proceso se abren por defecto? | Cerradas, con la descripción resumen. Con pocos procesos el jefe abre la que necesita; con muchos, la página no se vuelve una pared de tablas. |
| 11 | ¿El archivo guía se previsualiza? | No. Solo descarga. La previsualización de tipos variados tiene un costo que esta entrega no justifica. |
| 12 | ¿La marca «Falta el correo del solicitante» se muestra a todos los roles? | Sí, a todos los que ven la solicitud, para que sepan que falta; solo quien puede editar solicitantes ve el enlace «Agregar correo». |
