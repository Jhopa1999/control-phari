# Notas «antes/después» de la Ola 1 (BL-102)

Ola 1: accesibilidad y correcciones sin cambio visual (H-001, H-005, H-006, H-022, H-031, H-032, H-033, H-034). Rama `feat/bl-102-ola-1`, sobre la Ola 0 (`bd6c5a3`). Mediciones en el entorno aislado (web 3100, API 3101, `AUTH_MODE=dev-header`), 1440×900, tema claro, con el ejecutor `herramientas/ejecutor-auditoria-visual.mjs --fase roles` (axe con etiquetas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` y `best-practice`) sobre los cuatro roles.

## Resultado de axe

| Pantalla | Antes (violaciones) | Después |
|----------|---------------------|---------|
| Bitácora `/seguimiento/bitacora` (jefe y líder) | `aria-valid-attr-value` (H-001) | 0 |
| Mi trabajo `/mi-trabajo` (líder e integrante) | `label-content-name-mismatch` ×22, `target-size` ×9 (integrante) | 0 |
| Actividades recurrentes (jefe, líder, integrante) | `label-content-name-mismatch` ×3 | 0 |
| Portafolio `/seguimiento/portafolio` (jefe, líder, integrante) | `label-content-name-mismatch` ×1 | 0 |
| Inicio `/inicio` (cuatro roles) | `region` (H-032) | 0 |
| Documentos de cierre (jefe, líder, integrante) | `landmark-unique` ×1 | 0 |
| Planificación `/seguimiento/plan` (cuatro roles) | sin violaciones | 0 |

## Cambios por módulo

| Hallazgo | Módulo y pantalla | Antes | Después | Cambio visual |
|----------|-------------------|-------|---------|---------------|
| H-001 | Bitácora (M13) | Cada pestaña de la vista emitía `aria-controls` hacia un panel que no existe | `aria-controls` retirado de las dos pestañas; el panel no se crea | Ninguno |
| H-005 | Actividades recurrentes (M05) | `aria-label` «Vencidas: 0. Ir al grupo» sobre una tarjeta cuyo texto visible es «Vencidas 0» | Sin `aria-label`; el nombre sale del contenido visible más un `sr-only` «Ir al grupo» | Ninguno |
| H-005 | Mi trabajo (M04) y Planificación | Botones de avance y estado con nombre «Actualizar avance de «…» (actual: 45 %)» y «Cambiar estado de «…» (actual: …)», que no empezaban por el texto visible | «45 %. Actualizar avance de «…»» y «Por hacer. Cambiar estado de «…»»: el texto visible va primero | Ninguno |
| H-005 | Portafolio (M12) | Resumen «Qué incluye el portafolio» con texto visible «Alcance» | `aria-label` «Alcance. Qué incluye el portafolio» (el componente `FilterNote` antepone el texto visible cuando existe) | Ninguno |
| H-006 | Mi trabajo con integrante (M04) | El título de cada tarea quedaba 2 px bajo la fila del chip de código (`-mt-0.5`), de modo que 9 botones medían 22 px libres | Se quita `-mt-0.5` de la sublínea | Las filas de dos líneas de la tabla crecen 2 px (único cambio de la regresión visual en Mi trabajo con integrante) |
| H-022 | Planificación (M10) | Estado inicial «Elige una solicitud de la lista.» (texto compartido con Triage y Priorización) | `RequestWorkbench` admite `emptyTitle` y `emptyDescription` (por defecto, los textos anteriores); Planificación pasa «Elige una solicitud para ver o armar su plan.» | Solo el texto del estado sin selección. No se abre sola la única solicitud pendiente: sería una regla de comportamiento nueva |
| H-031 | Contador de la campana, Chat, Aplicaciones, selector de aplicaciones | 9 usos de `text-[10px]` y `text-[11px]` | `text-xs` (12 px) | Texto de 1 px más en esos nueve usos |
| H-032 | Barra superior de escritorio (todas las pantallas) | `<div>` | `<header>` con las mismas clases | Ninguno |
| H-033 | Documentos de cierre (M19) | La tabla de documentos base tenía `role="region"` con el mismo nombre que la sección «Documentos base» | El nombre de la región de la tabla pasa a «Tabla de documentos base» (y «Tabla de documentos de <proceso>») | Ninguno |
| H-034 | Menú lateral (M02) | El wordmark inverso del menú se cargaba sin prioridad | `priority` en el wordmark inverso (`BrandName`); el isotipo y la variante automática no cambian | Ninguno |

H-002 se cerró en la Ola 0 (D-01). Con `flujos-por-rol.mjs` sobre esta rama, «Líder crear usuario» devuelve 403 y las discrepancias de permisos por rol son las de la línea base (administrador 9, jefe 0, líder 1, integrante 1).

## Regresión visual (Linux, Docker)

Con las líneas base de la Ola 0, la primera corrida dio 85 diferencias de 90 capturas. Se midió el cuadro de píxeles distintos de cada una:

- 82 capturas: solo cambia el contador de la campana (recuadro aproximado de 45×13 px en la esquina superior derecha de la barra; entre 43 y 53 px distintos). Es H-031 (`notification-bell.tsx`, 11 px a 12 px).
- 2 capturas de Chat en claro y 2 en oscuro: el contador de la campana más la lista de conversaciones y el avatar (H-031).
- Mi trabajo con integrante (1440×900, claro): desplazamiento de 2 px por fila (H-006).
- Ninguna otra pantalla cambió: Planificación en la regresión muestra una solicitud seleccionada, por eso no aparece el texto de H-022; Aplicaciones no forma parte de las 90 capturas.

Las líneas base se actualizaron con `visual-docker.ps1 -Actualizar` (90 pasan) y una segunda corrida sin actualizar dio 90 de 90 sin diferencias.

## Excepciones frente a «sin cambio visual»

El plan de la Ola 1 las declara: H-031 (12 px), H-006 (2 px por fila de Mi trabajo) y H-022 (texto). Cualquier otra diferencia de píxeles habría sido un defecto; no hubo.
