# 10. Plan de implementación

Fase 11 del encargo (sección 15). Ordena la corrección de los 44 hallazgos de [08](08-matriz-de-hallazgos.md) en olas, con un PR por ola (o por grupo de módulos dentro de una ola), riesgo, esfuerzo y estrategia de regresión. Es un plan: no se implementó nada. Las decisiones que lo condicionan están en [11](11-decisiones-abiertas.md).

Este documento alimenta la Spec de Kiro (`requirements.md`, `design.md`, `tasks.md`) que pide la sección 15. La Spec no se genera aquí.

## 1. Principios del plan

1. **Incremental.** Ninguna ola reescribe componentes funcionales. Las vistas de más de 1000 líneas no se dividen dentro de las olas visuales (H-039 va aparte).
2. **Solo presentación.** Sin cambios de permisos, validaciones, contratos ni reglas de negocio (sección 18). Lo que los tocaría está en 11 y bloquea solo su tarea.
3. **Orden de la sección 15:** diagnóstico (hecho), sistema de diseño, estructura global, componentes, tablas, formularios, módulos, estados, accesibilidad y rendimiento, pruebas funcionales, regresión visual y revisión final.
4. **No se avanza con errores críticos introducidos** por la ola anterior. Cada ola termina con captura antes/después y comparación con la matriz.
5. **Cada PR actualiza** `docs/aplicacion/frontend-pantallas.md` y el `changelog.json` cuando cambia la interfaz (regla `55-sincronia-api-mcp-docs.md`), y no toca la API ni el MCP. Se pide confirmación en D-14 porque esta fase de auditoría no escribe en `docs/aplicacion`.
6. **Rama y PR.** Una rama por ola desde la integración; el responsable de integración la une. Este plan no hace pushes ni PR.

## 2. Resumen de olas

Esfuerzo en días-persona de un desarrollador frontend con revisión, **estimado** a partir de la matriz (S = horas, M = días, L = semana o más) y del tamaño de los archivos; no medido. Rango = escenario favorable y desfavorable.

| Ola | Contenido | Hallazgos | PR | Riesgo | Esfuerzo | Depende de |
| --- | --- | --- | --- | --- | ---: | --- |
| 0 | Línea base y decisiones | Todos | 1 (docs y herramientas) | Bajo | 2 a 3 d | Autorización de D-10 y D-14 |
| 1 | Accesibilidad y correcciones sin cambio visual | H-001, H-005, H-006, H-032, H-033, H-034, H-031, H-022 | 1 | Bajo | 3 a 5 d | Ola 0 |
| 2 | Tokens y estructura global | H-038, H-010, H-007, H-011, I-10 | 2 | Medio | 5 a 7 d | Ola 1; D-06 y D-07 |
| 3 | Componentes compartidos | H-020, H-021, I-04, H-037 (preparación) | 2 | Medio | 5 a 7 d | Ola 2 |
| 4 | Tablas | H-037, H-023, H-030, H-012 | 4 | Medio | 8 a 12 d | Ola 3 |
| 5 | Formularios | H-017, H-018, H-045, H-019, H-026 | 3 | Medio a alto | 8 a 12 d | Ola 3; D-03 y D-11 |
| 6 | Módulos puntuales | H-008, H-009, H-024, H-027, H-003, H-004, H-014, H-015, H-035, H-036, H-044, H-046 | 4 | Medio a alto | 10 a 15 d | Olas 3 a 5; D-01 a D-05, D-15 |
| 7 | Estados, accesibilidad final, rendimiento y cierre | Estados no evaluados, teclado, medición «después», calificaciones finales | 2 | Bajo | 5 a 7 d | Olas 1 a 6 |
| 8 (aparte) | Arquitectura frontend | H-039, H-040, H-041, H-042, H-043 | 1 por tema | Alto | 10 a 20 d | D-13; no bloquea la aprobación visual |

**Total olas 0 a 7: 46 a 68 días-persona (≈ 9 a 14 semanas de una persona).** La ola 8 no está incluida: es deuda técnica, no rúbrica. Hallazgos sin ola explícita (H-002, H-013 descartado, H-016, H-028, H-029, H-043) se explican en §7.

## 3. Detalle por ola

### Ola 0. Línea base y decisiones (2 a 3 d)
**Estado: hecha** en la rama `feat/bl-102-ola-0` (BL-102). Línea base y calibración visual en [12](12-resultados-de-pruebas-linea-base.md) (secciones «Línea base ejecutada en la ola 0» y «Calibración de regresión visual»); revisión de capturas pendientes en [14](14-revision-capturas-pendientes.md). Además de lo listado: `check:tokens` y job `visual` en CI, Knip como aviso y D-01 (`POST /users` solo para el jefe). La medición de `gap-5`/`p-5`, `rounded-lg` y `h-11` queda para la ola 2, que la necesita para los umbrales.

- Generar la Spec de Kiro con este plan.
- Congelar capturas «antes» del conjunto de pantallas de regresión (§6) con `herramientas/ejecutor-auditoria-visual.mjs` o con el proyecto de Playwright de la ola 7.
- Medir las líneas base que el análisis no contó: usos de `gap-5`/`p-5`, clasificación de los 176 `rounded-lg`, 9 usos de `h-11` sin prefijo, estado inicial del menú en sesión limpia (H-010).
- Pasar el script de tokens a `scripts/check-tokens.mjs` en modo aviso.
- **Salida:** autorización de D-06, D-07, D-10, D-14.

### Ola 1. Accesibilidad y correcciones sin cambio visual (3 a 5 d)

| Hallazgo | Cambio | Esfuerzo |
| --- | --- | --- |
| H-001 (crítico) | `aria-controls` hacia panel inexistente en Tabs de Bitácora | S |
| H-005 | `aria-label` que empieza por el texto visible en Mi trabajo, Recurrentes, Portafolio (22 nodos en Mi trabajo) | S |
| H-006 | Alto mínimo 24 px en 9 enlaces de Mi trabajo | S |
| H-032, H-033 | Landmark con nombre en la barra; nombres distintos por sección en Documentos de cierre | S |
| H-034 | `priority` en el logotipo | S |
| H-031 | 11 px a 12 px (9 usos) | S |
| H-022 | Texto propio del estado inicial de Planificación | S |

Pruebas: axe sin `aria-valid-attr-value`, `label-content-name-mismatch` ni `target-size` en las pantallas afectadas (se repite el mismo ejecutor del diagnóstico). Cierra el único crítico de accesibilidad (M13).

### Ola 2. Tokens y estructura global (5 a 7 d)
**Estado: PR 2a y PR 2b implementados** (BL-102). 2a: tokens y ancho wide. 2b: H-010, H-007 e I-10 (ver [08](08-matriz-de-hallazgos.md), «Hallazgos cerrados por la Ola 2b», y las mediciones de [07](07-estructura-global.md) §1). Pendientes de la ola: tareas 2.4 y 2.5 de la Spec (radios, alturas, escala de espaciado).

| Cambio | PR |
| --- | --- |
| Variables `--overlay`, `shadow-pop`, `shadow-modal`, `--container-*`; sustitución de 17 sombras, 75 `max-w`, 3 colores directos; `PageLayout` con tokens (04 §7) | 2a |
| Menú: plegado por defecto y pie compacto (H-010); contexto de la barra en rutas transversales (H-007); ancho de pantallas grandes según D-07 (H-011) | 2b |

Pruebas: regresión visual completa (cambia el pixel por la sombra y el velo); `check:tokens` pasa a bloqueante para sombras, `text-[1Xpx]` y colores directos.

### Ola 3. Componentes compartidos (5 a 7 d)

`Avatar`, `ProgressBar`, `DueBadge`, `Field` únicos; `RowActions` en Activos, Maestras, Áreas, Procesos y Equipo (H-021); jerarquía de acciones de Aprobaciones (H-020, BL-029); unificar paginación; revisar las 9 líneas con `h-11`. Sin cambios de comportamiento.

Pruebas: Jest/e2e existentes de las vistas tocadas y captura de cada una.

Estado: implementada en dos PR. La 3a cerró H-021. La 3b cerró H-020, creó `Avatar`, `ProgressBar`/`ProgressCell`, `CodeCell` y `GroupHeading` compartidos, escribió la regla de paginación y la de `h-11`, y retiró las 33 variantes arbitrarias de punto de corte con tokens equivalentes (`check:tokens`, `variante-arbitraria` de 33 a 0). Quedan fuera, por no ser equivalentes: `DueBadge` y `Field` locales (ola 4), `RequirementRow` (ola 5) y el contraste del velo `--overlay` (1,26:1, ola 7).

### Ola 4. Tablas (8 a 12 d, 4 PR)

Migración de las 19 vistas a `DataTable` según [06 §3](06-estandares-tablas-y-formularios.md): PR 4a grupo A, 4b grupo B, 4c grupo C, 4d ajustes puntuales (Portafolio reparte anchos, H-023; Maestras muestra nombre del catálogo y aplica al elegir, H-030; vacíos de poca ocupación, H-012 si se confirma con datos de volumen).

Criterio de aceptación por vista: ver 06 §3.

### Ola 5. Formularios (8 a 12 d, 3 PR)

| PR | Contenido | Dependencia |
| --- | --- | --- |
| 5a | `FormActionBar` fija en Triage y Priorización (H-017), formulario en dos columnas y ficha como panel lateral (H-018) | Ninguna |
| 5b | Acta de reunión por secciones con navegación interna (H-045) | D-11 |
| 5c | Priorización: aviso o precarga de la evaluación vigente (H-019); Controles: lista con búsqueda y paginación en lugar de dos mecanismos (H-026) | D-03 |

H-018 mueve la ficha de lugar: es un cambio de disposición, no de campos; aun así lo valida el usuario (D-11).

### Ola 6. Módulos puntuales (10 a 15 d, 4 PR)

| PR | Módulos | Contenido |
| --- | --- | --- |
| 6a | Capacidad (M11) | Reservar altura de la matriz y localizar desplazamientos (H-008); agrupar y mostrar chip solo en cambios (H-024, D-15) |
| 6b | Solicitudes y ficha (M06), Portafolio (M12), Planificación (M10), Mi trabajo (M04) | Reorganizar columnas de la ficha (H-027); reservar espacio de bloques tardíos (H-009) |
| 6c | Acceso por rol | Estado «sin acceso» en las 7 pantallas del administrador (H-003, H-004), peticiones condicionadas a capacidades (H-014), mensaje de la ficha de activo (H-015). Requiere D-02 |
| 6d | Rutas y configuración | Ruta canónica documentada (H-035, H-036), Maestras en solo lectura (H-044), agentes de IA con administrador (H-046). Requiere D-04, D-05 |

H-002 (permisos de `POST /users`) no es un PR visual: se resuelve con D-01 y, si se aprueba, un cambio de API aparte con Jest y contrato regenerado, que sigue la regla de sincronía API, MCP y documentación.

### Ola 7. Estados, cierre y medición (5 a 7 d, 2 PR)

- Recorrer los estados no evaluados: `error.tsx`, `global-error.tsx`, `not-found.tsx`, `RouteGuard` en modo `jwt`, sesión expirada, teclado y foco, `Ctrl+K`, flujos de rechazo y devolución, escritura en formularios y acciones destructivas (03 §6). Las marcadas «por verificar» en 06 §5 se cierran o pasan a hallazgo.
- Repetir el diagnóstico completo: axe en 220 pantallas, Lighthouse de 8 pantallas, trazas, 598 mediciones; comparar con la línea base.
- Recalcular la matriz [09](09-matriz-de-calificaciones-iniciales.md) con evidencia «después» y la regla ya fijada; informe ejecutivo final.
- Si algún módulo queda bajo 95, documentar causa (restricción de sección 18, decisión pendiente o límite de evidencia) y no ajustar la nota.

## 4. Orden de módulos

Criterios: error crítico abierto, nota más baja, número de hallazgos y dependencia de componentes compartidos. La ola dentro de paréntesis es donde se interviene.

| # | Módulo | Nota inicial | Por qué en este orden | Olas |
| ---: | --- | ---: | --- | --- |
| 1 | M02 Workspace y estructura | 87,3 | Todo el producto hereda su cambio | 1, 2 |
| 2 | M13 Bitácora y reporte semanal | 89,1 | Error crítico H-001 | 1, 4 |
| 3 | M04 Mi trabajo | 87,4 | Accesibilidad más baja (68) | 1, 6 |
| 4 | M18 Equipo y permisos | 89,3 | Crítico H-002 (decisión); visualmente conforme | 3, 6 |
| 5 | M19 Maestras y estructura | 86,4 | Segunda nota más baja; acciones de fila y tablas | 3, 4, 6 |
| 6 | M20 Configuración del sistema | 85,8 | Formularios largos y tablas | 4, 5 |
| 7 | M01 Acceso y cuenta | 85,3 | Nota más baja; sin captura revisada una a una: revisar primero | 7 |
| 8 | M07 Triage y M08 Priorización | 90,8 y 89,8 | Acción principal lejos (H-017) | 5 |
| 9 | M06 Solicitudes | 88,8 | Más usada; ficha larga | 6 |
| 10 | M09 Aprobaciones | 91,5 | Jerarquía de acciones | 3 |
| 11 | M11 Capacidad | 89,3 | Único rendimiento fuera de umbral | 6 |
| 12 | M12 Portafolio, M14 Reuniones, M15 Activos, M16 Controles | 88,2; 89,2; 88,8; 88,0 | Tablas, acta, controles | 4, 5, 6 |
| 13 | M03 Inicio, M05 Recurrentes, M10 Planificación | 91,3; 88,8; 92,4 | Ajustes menores | 1, 4, 6 |
| 14 | M17 Auditoría y Mis permisos, M21 Chat, M22 Asistente | 87,8; 92; 87,6 | Sin hallazgo mayor; pantallas por revisar | 7 |

**Nota sobre M01, M17 y M22:** la base de sus notas es 88 por falta de captura revisada; antes de intervenir se revisan (ola 0), porque pueden esconder hallazgos.

## 5. Puerta de calidad de cada PR

Cada PR de ola, antes de pedir la unión:

| Control | Cómo |
| --- | --- |
| Compilación y tipos | `npm run typecheck`, `npm run build`, lint de la web |
| Pruebas de la web | Specs de `e2e/` de las vistas tocadas y `accessibility.spec.ts` |
| Pruebas completas en CI | `npm run test:e2e` (60 specs) |
| Tokens | `check:tokens` sin empeorar |
| Regresión visual | Proyecto de capturas (§6): sin diferencias no aprobadas |
| Accesibilidad | axe en las pantallas y diálogos tocados, sin violaciones nuevas |
| Antes/después | Dos capturas por pantalla a 1440×900 y 1366×768 en los dos temas |
| Filas y alturas | Filas visibles medidas a 1366×768 y 1440×900 contra [04 §6.2](04-sistema-de-diseno.md) |
| Permisos | `flujos-por-rol.mjs` sin cambios de resultado (jefe, líder, integrante, administrador) |
| Documentación | `docs/aplicacion/frontend-pantallas.md` y `changelog.json` si cambia la interfaz |
| Codificación | `npm run check:encoding` |

Regla de avance: no se inicia el módulo siguiente con un error crítico abierto del anterior (sección 15).

## 6. Estrategia de regresión

### 6.1 Funcional

- La suite existente (`e2e/`, 60 specs, `workers: 1`, un solo Chromium) cubre flujos. Cada PR ejecuta las specs de su alcance y la CI corre todas.
- El flujo completo por roles (23 pasos) y la matriz de permisos (30 rutas × 4 roles) del diagnóstico se repiten al final de cada ola con `flujos-por-rol.mjs`. Hoy 11 de 12 acciones prohibidas se rechazan como esperado; el resultado debe ser idéntico, salvo si D-01 se aprueba.
- Lo no cubierto (rechazos, devoluciones, escritura en formularios, acciones destructivas) se añade como specs nuevas en la ola 7, no antes.

### 6.2 Visual con capturas de Playwright (propuesta, sin implementar)

Playwright 1.63 ya está en el repositorio y trae `expect(page).toHaveScreenshot()`: no requiere dependencia nueva. La propuesta añade un **proyecto** de Playwright separado para no alargar la suite funcional.

| Aspecto | Propuesta |
| --- | --- |
| Alcance inicial | 20 pantallas representativas (Panel, Mi trabajo, Solicitudes, ficha, Triage, Priorización, Aprobaciones, Planificación, Capacidad, Portafolio, Bitácora, Reuniones, Activos, Controles, Maestras, Equipo, Configuración, Agentes de IA, Auditoría, Chat) |
| Matriz | 20 pantallas × 2 temas × 2 resoluciones (1440×900 y 1366×768) = **80 capturas** con el jefe; más 10 capturas con integrante y administrador en las pantallas de acceso = **90** |
| Ampliación | 1920×1080 y 2560×1440 solo para 6 pantallas (Solicitudes, Capacidad, Portafolio, Panel, Documentos, Configuración): 24 capturas más, solo en ejecución nocturna |
| Componentes | Una página interna fuera del menú no se crea (sería código nuevo en producción). Los estados de componentes se capturan en las pantallas reales y en los diálogos que ya existen |
| Datos | Determinísticos: reutilizar el cargador de `herramientas/datos-prueba` (manifiesto con fechas fijas) en la base de la CI |
| Estabilidad | Reloj fijo (`page.clock`), `animations: 'disabled'`, `caret: 'hide'`, `reducedMotion: 'reduce'`, fuentes autoalojadas esperadas con `document.fonts.ready`, máscara de regiones dinámicas (hora, contadores de notificaciones, avatares generados) |
| Entorno | Solo Linux de CI con Chromium fijado a la versión de `@playwright/test`; no se aceptan líneas base de Windows |
| Líneas base | En el repositorio (`e2e/visual/__screenshots__`); se actualizan solo con un flujo manual `workflow_dispatch` o con `--update-snapshots` revisado en el PR |

**Umbrales** (por captura, a calibrar en la ola 0 repitiendo 20 ejecuciones sobre el mismo commit):

| Parámetro | Valor inicial | Criterio de calibración |
| --- | --- | --- |
| `threshold` (distancia de color por píxel, YIQ) | 0,2 | Valor por defecto de Playwright; se baja a 0,1 si no hay falsos positivos |
| `maxDiffPixelRatio` | 0,002 (0,2 % de la imagen) | A 1440×900 son unos 2600 píxeles; cubre el suavizado de texto sin dejar pasar un desplazamiento de 1 px de una fila |
| `maxDiffPixels` | no se usa | Se prefiere la razón: no depende de la resolución |
| Capturas de página completa | Solo en tablas con datos fijos; el resto, de ventana | Evita falsos positivos por altura variable |
| Reintentos | 1 (igual que la CI actual) | Un fallo que pasa al reintentar se registra como inestable |
| Cambio intencionado | Debe acompañarse de línea base nueva en el mismo PR y de captura en la descripción | Revisa una persona, nunca se actualiza automáticamente |

**Costo en CI (estimado, no medido):**

| Concepto | Estimación |
| --- | --- |
| Tiempo por captura (navegar, esperar red y fuentes, comparar) | 1,5 a 3 s |
| 90 capturas con la matriz inicial | 3 a 5 min |
| Preparación (build de la web, base y datos, instalación de Chromium) | 3 a 5 min si es un job nuevo; 0 si reutiliza el job existente |
| Ejecución nocturna ampliada (114 capturas) | 5 a 8 min |
| Almacenamiento de líneas base | 90 imágenes PNG de 60 a 150 KB = 5 a 14 MB; cada actualización masiva añade esa cifra al historial de Git |
| Artefactos de fallo | Solo las capturas con diferencia (real, esperada y diff), retención de 7 días |

Opciones de integración, de menor a mayor impacto en el tiempo del PR:

1. **Job paralelo `visual`** que se ejecuta cuando el PR toca `apps/web/**` (filtro `paths`): no alarga el job existente; consume minutos de runner (unos 8 a 10 por PR) y es la opción recomendada.
2. Dentro del job `Verificacion completa`: suma 3 a 5 min al camino crítico; descartada.
3. Solo nocturno: no bloquea el PR y detecta tarde; se usa como complemento para la matriz ampliada.

Riesgos y mitigación: falsos positivos por fuentes y antialias (mitigación: mismo runner, versión fija, calibración); líneas base que envejecen en olas grandes (actualización explícita por PR); datos que cambian el diseño (datos determinísticos); costo de revisión humana (solo las diferencias).

**Es una decisión que toca CI y el repositorio (D-10).** Mientras no se autorice, la regresión visual de cada ola se hace con el ejecutor de la auditoría y una comparación manual antes/después.

### 6.3 Rendimiento

Lighthouse (3 corridas, producción) de las 8 pantallas y trazas de Chrome al cerrar las olas 2, 6 y 7. Umbral: no empeorar la línea base y llevar Capacidad de 80 a ≥ 90 (H-008, CLS actual 0,479).

## 7. Hallazgos fuera de las olas visuales

| Hallazgo | Tratamiento |
| --- | --- |
| H-002 | Decisión de seguridad (D-01); no es de frontend |
| H-013 | Descartado en el diagnóstico (03 §4.3) |
| H-016 | Medir en producción; actuar solo si persiste |
| H-028, H-029 | Reproducir a mano antes de clasificar (cierre con documentos, GC4 y GC5) |
| H-039, H-040, H-041, H-042, H-043 | Ola 8: arquitectura; sin impacto en la rúbrica; H-043 es documentación fuera del alcance |

## 8. Incremental frente a rediseño

| Mejora incremental (en las olas 1 a 7) | Exigiría rediseño (no incluida; pide autorización) |
| --- | --- |
| Tokens, sombras, velo, anchos | Cambiar identidad, paleta de series nueva, barra superior marino |
| Accesibilidad, 11 px a 12 px | Reagrupar o renombrar el menú |
| Migrar 19 tablas a `DataTable` | Reconstruir la matriz de Capacidad |
| `FormActionBar`, dos columnas, acta por secciones | Alta de solicitud como página, acta en pasos |
| Estado «sin acceso» en cliente | Cambiar permisos de la API |
| Reservar altura, agrupar, chips solo en cambio | Librería de gráficos, cronograma, vistas guardadas, densidad por usuario |
| Documentar ruta canónica | Eliminar rutas o redirigir |

## 9. Riesgos del plan

| Riesgo | Efecto | Mitigación |
| --- | --- | --- |
| Falsos positivos de regresión visual | PR bloqueados sin causa | Calibrar en la ola 0; umbral por razón; reintento |
| Migración de tablas rompe una e2e que busca selectores | Fallo de la CI | Mantener `role` y nombres accesibles; correr la spec de la vista antes del PR |
| Cambio de disposición en Triage y Priorización altera el flujo de uso | Rechazo del usuario | Captura previa y validación con el usuario antes de fusionar la ola 5 |
| Decisiones sin respuesta | Olas 5 y 6 detenidas | Cada decisión bloquea solo su tarea (11); se avanza en el resto |
| Documentación de `docs/aplicacion` desactualizada | Aviso del job `docs-sync` | Incluirla en la puerta de calidad (§5) |
| Notas finales por debajo de 95 por falta de evidencia | Informe honesto con límites | Cerrar los estados no evaluados en la ola 7 |
| Estimaciones | Desvío | Se recalibran al cerrar la ola 2 con las horas reales |

## 10. Entregables por ola

Cada ola entrega: PR con descripción (qué se tocó, hallazgos cerrados, decisión usada), capturas antes/después, resultados de la puerta de calidad, actualización de las matrices 08 y 09 (hallazgos cerrados y nota con evidencia) y registro de lo que no se pudo evaluar.
