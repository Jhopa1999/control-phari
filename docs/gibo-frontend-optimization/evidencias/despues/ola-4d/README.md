# Evidencia antes y después del PR 4d (ola 4, BL-102)

Generada con `herramientas/evidencia-tablas-ola4d.mjs` (web en 3100 y API en 3101, `AUTH_MODE=dev-header`, datos de `datos-prueba/cargar-datos.mjs`). Carpetas:

- `antes/`: `origin/main` (commit `8ba63dd`, PR 4c).
- `despues/`: la rama `feat/bl-102-ola4-4d`.
- `volumen/volumen.json`: medición de la tarea 5.5 con datos de volumen (ver `12` §3.3).

Cada pantalla tiene un JSON (columnas, acciones de la primera fila, paginación, densidad, región, paradas de teclado, filas visibles sin desplazar) y capturas a 1440×900 y 1366×768 en claro y oscuro.

## Resultado por tabla

| Pantalla | Columnas, filas y acciones | Altura de fila | Filas visibles | Cambio |
| --- | --- | --- | --- | --- |
| Historial de versiones (diálogo) | Iguales | 40 px (igual) | Igual | Cabecera fija con `max-h-72`; pie solo con más de 25 versiones |
| Validaciones de Controles | Iguales (9 columnas) | 53 px (igual) | Igual | Suma el pie de paginación de 25 filas y el estado vacío por `DataTable` |
| Horarios del equipo y Festivos | Iguales | 45 px (igual) | Igual (12 y 9 filas) | El nombre accesible pasa de la tabla a la región; una parada de teclado más |
| Tareas con datos faltantes | Sin filas en los datos de prueba: no se pudo medir | — | — | Esqueleto de carga como `TableSkeleton`; el resto del DOM no cambia |
| Ficha del activo, Documentos y Solicitudes | Iguales | 40 px (igual) | Igual | Contenedor `rounded-xl bg-card shadow-card` en lugar de `rounded-lg border` |
| Administradores de SMTP | Iguales | 32 px (igual) | Igual | Suma el estado vacío |
| Solicitantes | Iguales | 32 px (igual) | Igual | Sin cambio visible |
| Equipo, Usuarios y Roles | Iguales | 41 px (igual) | Igual (15 y 13 filas) | Sin cambio visible |
| Mis permisos, Roles y alcance | Iguales | 32 px (igual) | Igual | Sin cambio visible |
| Mis permisos, Módulos | Tabla de 2 columnas pasa a lista | 36 px por fila | — | D-19 (06 §2.1) |
| Panel, Por estado y Por prioridad | Tabla de 3 columnas pasa a lista con la barra | 32 px a 34 px | A 1440×900 siguen visibles las 13 y las 4 filas (captura) | D-19 (06 §2.1); se pierde la cabecera de columnas |

Teclado y foco: cada tabla migrada es una región con nombre y una parada de teclado (`tabindex="0"`), después los controles de la fila y la paginación. Las listas del Panel y de Módulos no añaden paradas.

Límites: las capturas de Mi trabajo, con los datos base del jefe, no tienen tablas (estado vacío); su tabla no cambia en este PR. La prueba manual con lector de pantalla queda pendiente.
