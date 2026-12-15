# Correo del acta rediseñado y acta en PDF

Estado: implementado. Especificación visual del agente `disenador`; aquí quedan
las decisiones que la cierran y las muestras de revisión.

## Qué se resolvió

- **Correo** (`apps/api/src/modules/coordination/meeting/minutes-mail.ts`): un
  correo por destinatario, maquetado con tablas y estilos en línea para Outlook
  (motor Word), con `<style>` solo para modo oscuro (`prefers-color-scheme`,
  `[data-ogsc]`, `[data-ogsb]`) y móvil (≤ 480 px). Bloques: banda de marca con
  el logo GIBO por CID, saludo, tarjeta de resumen sin campos vacíos,
  «Tus compromisos» (solo si la persona tiene alguno), tabla de compromisos con
  color por vencimiento, decisiones, botón «Ver acta en GIBO» y pie. Agenda,
  participantes y observaciones van solo en el PDF. Versión de texto plano con lo
  mismo.
- **PDF** (`minutes-pdf.ts`): pdfmake en la API, en memoria. Se adjunta al correo
  y se descarga desde la web con `GET /meetings/:id/minutes.pdf`.
- **Imprimir**: se retiró «Imprimir / PDF» y la exportación Markdown armada en el
  navegador (`apps/web/src/lib/minutes.ts`). El PDF de la API sirve para imprimir
  y se elimina la ventana con script en línea que bloqueaba endurecer la CSP.

## Pendientes de la especificación, cerrados

| Pendiente | Decisión |
|---|---|
| Logos | `apps/web/public/brand/svg/wordmark` (negativo y positivo), copiados a `apps/api/assets/brand/`. El PNG del CID (`gibo-wordmark-negativo-240.png`, 240 × 86) se regenera con `scripts/render-minutes-logo.mjs`. |
| Estados terminales | `COMPLETADO` y `ARCHIVADO` usan el tono «Cerrado». El resto se clasifica por fecha. |
| Zona horaria | `appTimeZone()` (`RECURRING_ACTIVITY_TIMEZONE`, `America/Lima` por defecto) para «hoy» y para la hora de «Generado por GIBO». |
| Nombre del archivo | `Acta_<titulo-slug>_<AAAA-MM-DD>.pdf`, como pidió el encargo (la especificación proponía `acta-AAAA-MM-DD-slug.pdf`). |
| Fuentes del PDF | Inter (Regular, Medium, SemiBold) y Montserrat Bold estáticas, OFL, en `apps/api/assets/fonts/`. |

## Ajustes tras la revisión visual

- Móvil: las celdas apiladas de cada compromiso se compactan (sin separador entre
  ellas, padding reducido) y el filete de color sigue a la izquierda de toda la
  tarjeta.
- Modo oscuro: los separadores de la tabla usan el `hairline` oscuro.

## Limitaciones conocidas

- Outlook no descarga webfonts: verán Segoe UI, como se esperaba.
- pdfmake no genera PDF etiquetado (PDF/UA).
- Falta la validación manual en Outlook clásico, OWA y Outlook móvil, y con lector
  de pantalla.

## Muestras

Datos de ejemplo: 13 compromisos, 5 participantes y 1 externo. Generadas sin
enviar correos.

- [`muestras/acta-correo-pdf/captura-correo-escritorio.png`](muestras/acta-correo-pdf/captura-correo-escritorio.png)
- [`muestras/acta-correo-pdf/captura-correo-movil.png`](muestras/acta-correo-pdf/captura-correo-movil.png)
- [`muestras/acta-correo-pdf/captura-correo-oscuro.png`](muestras/acta-correo-pdf/captura-correo-oscuro.png)
- [`muestras/acta-correo-pdf/acta-muestra.pdf`](muestras/acta-correo-pdf/acta-muestra.pdf)
- [`muestras/acta-correo-pdf/correo-acta.html`](muestras/acta-correo-pdf/correo-acta.html): HTML tal como se envía (logo por `cid:`).
- [`muestras/acta-correo-pdf/correo-acta-vista.html`](muestras/acta-correo-pdf/correo-acta-vista.html): mismo correo con el logo embebido, para abrirlo en el navegador.
- [`muestras/acta-correo-pdf/correo-acta-externo-vista.html`](muestras/acta-correo-pdf/correo-acta-externo-vista.html): correo para un destinatario externo.
- [`muestras/acta-correo-pdf/correo-acta.txt`](muestras/acta-correo-pdf/correo-acta.txt): versión de texto plano.
