# Evidencia del PR-B de la ola 5 (BL-102, formularios)

Capturas «antes» y «después» del diálogo «Nueva acta de reunión» y «Editar acta» (jefe, 1440×900 y 1366×768, claro y oscuro; además 390×667 de «Nueva acta» en claro) tomadas en la réplica Linux de la CI (contenedor `mcr.microsoft.com/playwright:v1.63.0-noble`, Postgres propio, API y web con faketime en `2026-12-22 15:04:00`, datos de `datos-prueba`). «Antes» usa los dos archivos del código base (`origin/main`) sobre la misma compilación. Nombres: `antes/ola-5b/` y `despues/ola-5b/`; `nueva-final` es el cuerpo desplazado al final.

## Cambio visual

- Barra de navegación pegajosa bajo el encabezado con «Datos generales», «Personas» y «Contenido del acta» (la sección a la vista, con fondo suave, subrayado y `aria-current`), y títulos `h3` de sección con una línea fina entre secciones.
- Mismos campos, mismo orden, mismos textos. El foco inicial sigue en el primer campo.
- La barra ocupa 41 px del cuerpo visible (45 px en táctil), como anotó la especificación.
- A 390 px la barra se desplaza en horizontal y el tercer enlace queda parcialmente visible.

## Pruebas

- `e2e/ola5-formularios.spec.ts`, describe «PR-B»: 4 de 4. Cuerpo exacto de `POST /meetings`; `PATCH` sin `participantUserIds` ni `externalParticipants` al cambiar solo el título y con `durationMinutes`; con ellos al cambiar un participante (paridad verde también sobre el código base antes del cambio); navegación sin cambiar `location.hash` ni el scroll de la ventana; orden de Tab; foco inicial en «Proceso»; foco al primer error con la sección fuera de vista; axe en Nueva acta, Editar acta y a 390 px.
- Acta cerrada: el botón «Editar acta» no existe (solo se edita un acta abierta), así que el formulario con IA no se abre; la prueba lo afirma.
- Regresión: 262 de 267 pasaron (5 omitidas de origen) en `ola5-formularios`, `bitacora-integracion`, `reuniones-participantes`, `reuniones-enviar-acta`, `modulos-puntuales`, `tarjetas-moviles`, `accessibility` y `web-lib`. Los fallos locales conocidos (`catalogs.spec.ts:149`, `cierre-documentos.spec.ts:452`, `reuniones-participantes.spec.ts:192`, doc 16) no aparecieron en este conjunto (no se ejecutó catalogs ni cierre-documentos) y no se atribuyen al PR.
- Regresión visual (`npm run test:visual`, réplica Linux): 89 de 94 pasan, incluidas las 4 líneas base `reuniones-*` y las de Triage y Priorización. Fallan 5 capturas de acceso del rol administrador a 1440×900 en claro (panel, mi-trabajo, equipo, maestras, auditoría), todas con 55 píxeles de diferencia (0,01). Ninguna es una pantalla del PR; no se atribuyen y no se regeneró ninguna línea base.