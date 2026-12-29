# Evidencia antes/después del PR 4b (ola 4, BL-102)

Generada con `docs/gibo-frontend-optimization/herramientas/evidencia-tablas-ola4.mjs` contra el entorno aislado (web 3100, API 3101, Postgres en 5434, `dev-header`), con la misma base y los datos de `datos-prueba` cargados en ambas pasadas. `antes/` es `origin/main` (b05d506, con el PR 4a) y `despues/` es la rama `feat/bl-102-ola4-4b`. Cada carpeta trae capturas a 1440×900 y 1366×768 en tema claro y oscuro y un JSON por pantalla (columnas, acciones de la primera fila, ordenación, paginación, densidad, región desplazable, paradas de teclado, filas visibles sin desplazar). Portafolio y Maestras traen además las capturas de los estados cargando y error.

## Resultado por pantalla

| Pantalla | Resultado del JSON antes y después |
| --- | --- |
| Solicitudes, Auditoría, Activos, Documentos, Aprobaciones (4 colas), Capacidad (resumen), Maestras | Idénticos en región, densidad, columnas (y las visibles), ordenables, filas, altura de fila, acciones, paginación, paradas de teclado, ancho y foco. Filas visibles iguales a 1440×900 y a 1366×768. |
| Bitácora | Igual (con los datos cargados la tabla aparece en las mediciones solo cuando hay diarios). |
| Portafolio | Idéntico en columnas, orden, acciones, paginación, filas visibles (8 y 6) y sin desbordamiento horizontal. Cambian los anchos de columna (H-023): ver tabla siguiente. |
| Plan (fases y tareas) | No se mide aquí (la ruta exige el id de una solicitud). Cubierto por el mismo cambio mecánico y por las especificaciones e2e de Plan. |

## Portafolio (H-023), `portafolio-medicion-antes.json` y `portafolio-medicion-despues.json`

| Medida | Antes 1440×900 | Después 1440×900 | Antes 1366×768 | Después 1366×768 |
| --- | --- | --- | --- | --- |
| Títulos recortados (de 25 filas) | 23 | **0** | 25 | **2** |
| Filas visibles sin desplazar | 8 | 8 | 6 | 6 |
| Desbordamiento horizontal | no | no | no | no |
| Filtro «Estado» («9 seleccionados») recortado | sí | **no** | sí | **no** |
| Ancho de la columna Título (px) | 260 | 329 | 235 | 255 |
| Altura de la barra de filtros (px) | 36 | 36 | 36 | 36 |

Cumple los criterios de la especificación: bajan los títulos truncados, no se pierde ninguna fila visible, no hay desbordamiento y el filtro muestra su resumen completo.

## Maestras (H-030, D-17)

Sin botón «Aplicar»; «Catálogo» es un selector y filtra al elegir; «Limpiar filtros» solo con un filtro activo; el código del catálogo va en gris y la etiqueta en negrita. La tabla conserva columnas, orden, densidad `compact` y paginación de 25 (JSON igual). Las capturas de estados están en `antes/` y `despues/`.

## Regresión visual (réplica Linux de la CI con faketime)

84 de 94 capturas pasaron sin cambios. Fallaron exactamente las 10 previstas (`portafolio-*` ×4, `maestras-*` ×4, `acceso-admin-maestras` y `acceso-integrante-maestras`); ninguna pantalla no tocada falló, por lo que no hubo que contrastar nada contra `origin/main`. Se actualizaron solo esas 10 líneas base y un nuevo pase de las dos familias dio 10 de 10.
