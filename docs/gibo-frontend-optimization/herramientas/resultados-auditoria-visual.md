# Resultados de la auditoría visual real (fase 2)

Fecha de ejecución: 2026-12-22. Entorno aislado (web 3100, API 3101, `AUTH_MODE=dev-header`, datos de `datos-prueba/MANIFIESTO.md`). Navegador: Chromium headless de Playwright 1.63 (`@playwright/test`) y axe-core (`@axe-core/playwright`).

Ejecutor: [`ejecutor-auditoria-visual.mjs`](ejecutor-auditoria-visual.mjs). Agregador: [`resumir-auditoria-visual.mjs`](resumir-auditoria-visual.mjs). No están en `e2e/`, así que la CI no los ejecuta.

## Evidencia (fuera del repositorio)

- Evidencia válida: `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/` (655 capturas PNG, 6 carpetas de fase con `metricas.jsonl` y `estado.json`; unos 110 MB). Cada línea del JSONL trae las métricas, los resultados de axe, la consola, las peticiones fallidas y duplicadas y la ruta de la captura.
- Resumen agregado generado por el agregador (tablas completas por ruta, axe, diálogos): `C:/Users/analistabi2/gibo-ui-audit/evidencias/2026-12-22/corrida-2/resumen-agregado.md`.
- Las carpetas `roles/`, `oscuro/`, `dialogos/` y `zoom/` directamente bajo `2026-12-22/` son una **primera corrida descartada** (el script de ocultación del indicador de Next lanzaba una excepción propia y no ocultaba el indicador). No se usan en este documento. No se borraron.

## Cobertura real

| Fase | Qué cubre | Mediciones |
|---|---|---|
| roles | 42 rutas (38 estáticas y 4 dinámicas resueltas por la API) × admin, jefe, líder, integrante · 1440×900 · claro · axe + captura completa; más 5 rutas públicas/de cuenta con jefe | 173 |
| oscuro | las mismas rutas con jefe · 1440×900 · oscuro · axe | 47 |
| viewports | 42 rutas con jefe · 1280×720, 1366×768, 1920×1080, 2560×1440 · claro | 168 |
| zoom | 15 pantallas representativas con jefe · 80, 100, 125 y 150 % sobre 1440×900 · claro | 60 |
| tableta y móvil | las mismas 15 con jefe · 768×1024 y 375×812 · claro y oscuro | 60 |
| rolesvp | las mismas 15 con líder, integrante y admin · 1280×720 y 1920×1080 · claro | 90 |
| diálogos | 17 pantallas con jefe · 1440×900 claro, 1280×720 claro, 1440×900 oscuro · abre sin enviar | 51 unidades, 57 botones pulsados, 54 abrieron una superficie |

Total: **598 mediciones pantalla×rol×viewport×zoom×tema** (22 combinaciones distintas, 47 rutas distintas), 0 fallos de ejecución, 655 capturas. axe se ejecutó en 220 (173 claro, 47 oscuro) y en cada diálogo abierto. Las capturas son de página completa; si la pantalla desplaza dentro de un contenedor interno, la captura solo muestra la vista (el ejecutor lo registra en `desplazadores`).

Cómo se emula el zoom: viewport = tamaño/zoom con `deviceScaleFactor` = zoom. Reproduce el diseño CSS del zoom real, no la interfaz del navegador. El indicador de Next en desarrollo (`nextjs-portal`) se oculta con una hoja de estilo inyectada; las capturas confirman que no aparece.

### No evaluado, con motivo

- `/asistente/[id]`: no hay conversaciones. El asistente no está configurado en este entorno (ver `entorno-aislado.md`).
- Subida de archivos, envío de actas y correos: sin S3 ni SMTP en el entorno aislado. No se probó.
- Envío de formularios y flujos completos de escritura: el ejecutor solo abre y cierra diálogos. No se evaluó guardar, validar ni confirmar acciones destructivas.
- Pantallas sin botón de apertura detectable con el selector del ejecutor (`nueva/crear/editar/filtros…`), con jefe: `/demanda/triage`, `/seguimiento/portafolio`, `/seguimiento/tareas` (redirige a `/mi-trabajo`), `/actividades-recurrentes`, `/mi-trabajo` y `/seguimiento/plan`. Sus superficies secundarias no se capturaron.
- «Más filtros» de `/seguimiento/bitacora`: se hizo clic y no apareció `dialog` ni panel lateral. Se capturó la pantalla, pero no se midió la superficie.
- `/administracion/ia`, `/administracion/configuracion-smtp`, `/administracion/tokens-acceso` con el rol jefe: la pantalla responde «No tienes acceso a esta pantalla» (solo administrador). Con jefe solo se evaluó ese estado. Las mediciones con admin sí están en la fase roles.
- Rol líder, integrante y admin solo en 1440×900 (todas las rutas) y en 1280×720 y 1920×1080 (muestra de 15). Tableta, móvil y zoom: solo jefe.
- Tabla de `/activos/capacidad`: el detector encontró 0 filas de datos (puede ser una grilla con otra estructura); no se midió la densidad.
- Datos: sin ocurrencias vencidas de actividades recurrentes ni conversaciones del asistente (limitaciones del manifiesto).
- Playwright MCP y Chrome DevTools MCP no están disponibles en esta sesión ni se pueden configurar (`.kiro/settings` protegido). Todo se hizo con el ejecutor de Playwright; no hubo inspección interactiva puntual con MCP.
- Rendimiento: no se midió con Lighthouse ni Web Vitals. Solo hay tiempos de estabilización y la advertencia de LCP de consola. Todo se midió en modo desarrollo (peticiones y tiempos no equivalen a producción).

## Hallazgos

Severidad según el impacto observado. Las métricas salen de `corrida-2/*/metricas.jsonl`.

### Alta

1. **ARIA inválido crítico en `/seguimiento/bitacora` (y `/seguimiento/novedades`, que redirige a ella).** axe `aria-valid-attr-value`, impacto crítico: la pestaña `#radix-_r_1b_-trigger-mis` tiene `aria-controls="radix-_r_1b_-content-mis"` y ese contenido no existe en el DOM. Aparece con jefe, líder y admin en claro y con jefe en oscuro (4 pantallas en claro, 2 en oscuro). Evidencia: `corrida-2/roles/metricas.jsonl`, `corrida-2/oscuro/metricas.jsonl` (regla `aria-valid-attr-value`).
2. **Nombres accesibles que no contienen el texto visible** (`label-content-name-mismatch`, serio): `/mi-trabajo` y `/seguimiento/tareas` con integrante (22 nodos en cada una; ejemplo: el control de avance dentro de `#mt-grupo-overdue`), `/mi-trabajo` con líder (2), `/actividades-recurrentes` (3 nodos, p. ej. `button[aria-label="Vencidas: 0. Ir al grupo"]`), `/seguimiento/portafolio` (1). 10 pantallas en claro y 2 en oscuro.
3. **Objetivos táctiles de menos de 24 px** (`target-size`, serio): `/mi-trabajo` y `/seguimiento/tareas` con integrante, 9 nodos cada una (enlaces de título `min-h-6` de 22 px de alto con vecinos a menos de 24 px).
4. **El indicador de contexto de la barra superior es incorrecto.** En las capturas de `/perfil` (admin) y de `/administracion/ia` (jefe) el breadcrumb dice «Workspace › Demanda». Evidencia visual: `corrida-2/roles/capturas/admin/1440x900_z100_claro/admin__1440x900__z100__claro__perfil.png` y `corrida-2/roles/capturas/jefe/1440x900_z100_claro/jefe__1440x900__z100__claro__administracion_ia.png`. No se comprobó pantalla por pantalla; el texto del breadcrumb no se registra en las métricas.

### Media

5. **Aprovechamiento del espacio a 2560×1440.** En `/demanda/solicitudes` el área principal mide 2320 px y el contenido queda centrado con 279–280 px de margen por lado y 380 px vacíos bajo la tabla (a 1920×1080 el margen es de 31/32 px). La mediana de la vista ocupada por contenido (jefe, claro) es de 61 % a 2560×1440, 83 % a 1920×1080, 95 % a 1440×900 y 100 % a 1280×720/1366×768 (con desplazamiento vertical en 24 de 42 pantallas en esos dos). Evidencia: `corrida-2/viewports/capturas/jefe/2560x1440_z100_claro/jefe__2560x1440__z100__claro__demanda_solicitudes.png`.
6. **Pantallas poco ocupadas a 1440×900 (jefe):** `/administracion/areas` 38 %, `/administracion/procesos` 34 %, `/seguimiento/proyectos` 32 %, `/seguimiento/bitacora` 37 %, `/mi-trabajo` 42 %. Las tres pantallas de solo administrador con jefe muestran un bloque de 189 px (17 %), que es el aviso de acceso denegado.
7. **Altura de controles dispersa.** En la mediana, botón 32 px, input 32 px, H1 20 px y encabezado global 56 px, pero el máximo de botón llega a 88 px en `/activos/capacidad`, 76 en `/administracion/frameworks`, 66 en `/actividades-recurrentes`, 64 en `/seguimiento/portafolio` y 56 en `/demanda/priorizacion` (donde un input mide 80 px). No se verificó si cada caso es un botón o una tarjeta clicable.
8. **Peticiones que el rol no puede satisfacer.** 403/404 en la consola: admin recibe 403 en `my-work`, `commitments/my-work`, `closure/pending-documents` (9 cada una), `portfolio`, `portfolio/summary`, `coordination/people`, `assets`, `weekly-reports`, `documents`; integrante recibe 403 en `users` (6) y en `requests/:id/{triage,priority,approval,plan}`; líder e integrante reciben 404 en `assets/:id` (8). Total en consola: 71 errores 403 y 16 errores 404 en 598 cargas.
9. **Peticiones duplicadas.** `dev/actors`, `assistant/status`, `notifications` y `chat/unread` se piden 2 veces en las 598 cargas; `catalog-items` 2 veces en 327; `processes` hasta 3 veces (185); `capacity/weekly` hasta 4 (20); `my-work`, `commitments/my-work`, `closure/pending-documents` y `recurring-activities/occurrences/my-work` hasta 3 (43). El modo desarrollo de React puede duplicar efectos; no se verificó en un build de producción.
10. **Formularios largos en panel lateral.** «Nueva acta» y «Editar acta» tienen 33 y 32 campos en un panel de 560 px de ancho (96 % del alto de la vista). Los demás: «Nueva solicitud» 6 campos en diálogo de 720 px, activos 13–14 campos en 560 px, maestras/áreas/procesos/solicitantes 4–7 campos en 440 px. Tres anchos de superficie (720, 560, 440). Ninguna superficie sobresale de la vista en 1280×720 ni en 1440×900, y axe no reportó violaciones serias en ninguna.
11. **El menú lateral recorta contenido a 900 px de alto**: en `/administracion/ia` (1440×900) el grupo «Gobierno» del menú queda cortado en el borde inferior del bloque de navegación. Visible solo en captura; no se midió.

### Baja

12. Advertencia de consola LCP: el logotipo `/brand/svg/wordmark/gibo-wordmark-negativo.svg` se detecta como LCP sin `loading="eager"` (37 ocurrencias en 6 rutas).
13. axe `region` (moderado): contenido fuera de landmarks, 1 nodo en las 220 pantallas con axe (el botón de Chat de la barra superior). `landmark-unique` en `/administracion/documentos-cierre` (3 pantallas).
14. Rutas que redirigen: `/seguimiento/tareas` → `/mi-trabajo`; `/seguimiento/compromisos` → `/seguimiento/reuniones?tab=compromisos`; `/seguimiento/novedades` → `/seguimiento/bitacora`; `/activos/catalogo/:id/historial` → `/activos/catalogo/:id?tab=solicitudes`.
15. Tamaño de fuente mínimo observado en el contenido: 11 px (`/aplicaciones`, `/chat`, `/seguimiento/reuniones`, 11 px también en móvil); 12–13 px en la mayoría; cuerpo 14 px.

### Sin hallazgo (medido, con límites)

- **Desbordamiento horizontal: 0 de 598 mediciones** (documento y elementos fuera de la vista), incluidos 375 px y 150 % de zoom (viewport CSS de 960×600). En tableta, `/seguimiento/portafolio` tiene una tabla de 924 px dentro de un contenedor que desplaza 206 px (desplazamiento interno intencional). En móvil el menú lateral se colapsa (ancho 0) y las tablas pasan a tarjetas (`demanda/solicitudes`, captura de 375×4609). El detector ignora elementos contenidos por un ancestro con `overflow` y no reporta texto truncado con elipsis (se cuenta aparte).
- **Elementos cortados** (97 pantallas): todos son `line-clamp-1/2` de textos de celda y resumen (p. ej. `span.line-clamp-1.text-meta`, `#portafolio-estado-valor`). No se juzgó si se pierde información útil; en `/demanda/solicitudes` la columna «Activo» muestra «Activo R20:…».
- **Densidad de tablas (jefe, 1440×900):** filas de 32 px (maestras, auditoría, áreas, procesos), 40 px (solicitudes, catálogo de activos), 41–52 px (equipo, documentos, revisión) y 71 px (portafolio, 12 filas).
- **Zoom 80/100/125/150 %:** 15 pantallas por nivel, sin desbordamiento horizontal ni elementos fuera de la vista.
- **Diálogos:** 0 violaciones serias o críticas de axe en las 54 superficies abiertas (de 57 botones pulsados).
- No se revisó contraste de color por criterio propio: solo lo que axe reporta (no reportó `color-contrast` en ninguna pantalla, claro ni oscuro).

## Reproducir

```
node docs/gibo-frontend-optimization/herramientas/ejecutor-auditoria-visual.mjs --fase roles
# fases: roles | oscuro | dialogos | zoom | tableta | rolesvp | viewports  (reanudables)
node docs/gibo-frontend-optimization/herramientas/resumir-auditoria-visual.mjs <dir-evidencias> > resumen.md
```

Opciones: `--salida`, `--web`, `--api`, `--solo <fragmento de ruta>`, `--visible`. Solo acepta `localhost:3100/3101`.
