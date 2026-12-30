# Evidencia antes/después del PR 4c (ola 4, BL-102)

Generada con `docs/gibo-frontend-optimization/herramientas/evidencia-tablas-ola4c.mjs` contra el entorno aislado (web 3100, API 3101, Postgres en 5434, `dev-header`), con la misma base en ambas pasadas. `antes/` sirve el código de `origin/main` (9a6a48c, con el PR 4b) y `despues/` la rama `feat/bl-102-ola4-4c`. Cada carpeta trae capturas a 1440×900 y 1366×768 en tema claro y oscuro y un JSON por pantalla (columnas, alineación, acciones de la primera fila, paginación, densidad, región desplazable, paradas de teclado y filas visibles sin desplazar).

## Resultado por tabla

| Tabla | Antes y después |
| --- | --- |
| Perfil, tokens de acceso | Mismas 6 columnas, 3 filas, altura de fila de 40 px y filas visibles. Sin pie (no supera 25 filas). Suma una región con nombre «Mis tokens de acceso» y una parada de teclado. |
| Indicadores, tiempo de entrega por ruta y por complejidad | Mismas columnas, filas y altura (32 px, densidad `compact`). Suman una región con nombre y una parada de teclado cada una. |
| Cumplimiento por actividad, por responsable y por persona | Mismas columnas (11, 9 y 9), filas, altura de fila y filas visibles; a 1366×768 la primera tabla se desplaza en horizontal igual que antes. Las cifras pasan a alinearse a la derecha. |
| Definiciones de actividades recurrentes | Mismas 8 columnas, 10 filas, altura de 53 px, 21 paradas de teclado y filas visibles (10 y 8). Suma el pie «1–10 de 10 definiciones» (visible en la captura `despues/recurrentes-gestion-*`; el JSON no lo recoge porque la medición busca el pie fuera del contenedor nuevo). |
| Tareas de la fase (Ejecución de la ficha) | Mismas 5 columnas, filas, altura y paradas de teclado. |
| Compromisos de Reuniones y Ocurrencias de Actividades recurrentes | Sin filas en los datos de esta base (la vista muestra su estado vacío), por lo que no hay tabla que medir. Los e2e de `bitacora-integracion` y `actividades-recurrentes` cubren su contenido. |

Ninguna tabla pasa a lista (D-19): todas tienen 3 o más columnas útiles.

## Regresión visual (réplica Linux de la CI con faketime)

94 de 94 capturas pasaron sin cambios, de modo que no hubo que actualizar ninguna línea base. Las pantallas de 4c no están en el proyecto `visual` con filas de estas tablas.
