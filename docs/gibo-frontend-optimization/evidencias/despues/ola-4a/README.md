# Evidencia antes/después del PR 4a (ola 4, BL-102)

Generada con `docs/gibo-frontend-optimization/herramientas/evidencia-tablas-ola4.mjs` contra el entorno aislado (web 3100, API 3101, Postgres en 5434, `dev-header`). `antes/` es `origin/main` (904e275) y `despues/` es la rama `feat/bl-102-ola-4a`, con los mismos datos. Cada carpeta trae capturas a 1440×900 y 1366×768 en tema claro y oscuro, capturas de los estados (cargando, error, vacío y sin resultados en Tokens) y un JSON por pantalla con columnas, acciones de la primera fila, ordenación, paginación, densidad, región desplazable, paradas de teclado y filas visibles sin desplazar.

Datos de la medición: 31 tokens (30 creados por API), 4 documentos base de cierre, 3 modelos de IA y 12 filas de consumo (insertadas en la base aislada). Las capturas de «Agentes de IA» son de página completa. El script solo mide tablas visibles; el Catálogo de modelos nace plegado y se midió aparte (ver abajo).

## Resultado por tabla

| Tabla | Columnas y orden | Acciones | Ordenación | Paginación | Estados | Cambios medidos |
| --- | --- | --- | --- | --- | --- | --- |
| Áreas | iguales | iguales | no hay | no hay | cargando, error («No fue posible cargar las áreas.» con Reintentar) y vacío («No hay áreas todavía.») iguales | ninguno en las mediciones; el contenedor pasa de `rounded-lg` a `rounded-xl` |
| Procesos | iguales | iguales | no hay | no hay | cargando, error y vacío iguales | ninguno |
| Documentos de cierre | iguales | iguales | no hay | no hay | cargando y error iguales | ninguno |
| Tokens de acceso | iguales | «Revocar» igual | no hay | `ListPager` «Paginación de tokens», 25 por página, igual | cargando y error iguales; vacío: «No hay tokens que coincidan» pasa a «Aún no hay tokens.»; con filtro: nuevo «Ningún resultado coincide con los filtros.» con «Limpiar filtros», que restablece el estado | región desplazable con nombre y foco por teclado (+1 parada), densidad `twoline` (fila de 51 a 52 px): a 1440×900 se ven 8 filas sin desplazar en lugar de 9 y a 1366×768 las mismas que antes |
| Catálogo de modelos | iguales | iguales | no hay | no hay | error: aviso en línea pasa a `ErrorState` («No fue posible cargar el catálogo de modelos.»); cargando y vacío iguales | la fila mide 153 px por el contenido (capacidades), así que la densidad `twoline` no cambia la altura |
| Consumo (Por agente y Por modelo) | iguales | no hay | orden fijo por costo | no hay | estados de la sección sin cambio | ninguno (filas de 32 px) |

En Tokens, la medición de «filas visibles» cambia solo por los 1 px de la densidad `twoline` que fija el diseñador; no se oculta ningún dato. Las tablas de Áreas, Procesos, Cierre y Tokens no existen en el proyecto `visual`.

Corrección tras la revisión (B1): DataView y DataTable aceptan surface="card" (con ordered={false}) y Tokens, Catálogo de modelos y Consumo conservan la tarjeta ounded-xl bg-card shadow-card que ya tenían, de modo que cargando, error, vacío y sin resultados quedan dentro de ella. Se regeneraron las capturas y los JSON de 	okens-acceso e ia-catalogo-y-consumo en despues/ y se comprobó que ntes y despues solo difieren en lo previsto (textos de Tokens, ErrorState del Catálogo, densidad 	woline). Los umbrales del proyecto visual no miden borde, sombra ni fondo, así que «94 de 94» no demostraba este punto.
