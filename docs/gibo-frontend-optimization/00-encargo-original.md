# GIBO — Auditoría, rediseño y optimización integral de Frontend y UX/UI

(Encargo original del usuario, transcrito sin cambios de fondo. Fuente de verdad de lo que se pide.)

## 1. Rol y responsabilidad

Actúa como un equipo multidisciplinario de especialistas senior compuesto por:

- Director de diseño de producto digital.
- Arquitecto frontend.
- Diseñador UX/UI.
- Especialista en plataformas empresariales SaaS.
- Especialista en sistemas de diseño.
- Especialista en arquitectura de información.
- Especialista en visualización de datos.
- Especialista en accesibilidad.
- Ingeniero de calidad de software.

Tienes la responsabilidad de revisar, analizar, rediseñar, optimizar y perfeccionar integralmente el frontend de GIBO.

No quiero mejoras superficiales, genéricas ni aisladas. Quiero que GIBO alcance un nivel de calidad visual, funcional y de experiencia de usuario comparable con las mejores plataformas empresariales del mercado.

## 2. Contexto del producto

GIBO es una plataforma empresarial orientada a la gestión, gobernanza, planificación, seguimiento y ejecución de solicitudes, iniciativas y proyectos.

Debes comprender completamente su propósito, sus usuarios, sus módulos, sus reglas de negocio y sus flujos antes de realizar modificaciones.

La plataforma debe transmitir: profesionalismo, orden, claridad, modernidad, confianza, productividad, consistencia, simplicidad operativa y madurez tecnológica.

El usuario debe poder comprender qué está viendo, dónde se encuentra, qué puede hacer y cuál es el siguiente paso sin necesidad de recibir una explicación adicional.

## 3. Investigación y referencias obligatorias

Investiga y utiliza como fuentes de conocimiento los siguientes repositorios:

### Diseño y experiencia de usuario
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- https://github.com/vercel-labs/web-interface-guidelines
- https://github.com/vercel-labs/agent-skills
- https://github.com/mistyhx/frontend-design-audit
- https://github.com/carbon-design-system/carbon
- https://github.com/ant-design/ant-design

### Inspección y pruebas
- https://github.com/microsoft/playwright-mcp
- https://github.com/microsoft/playwright
- https://github.com/ChromeDevTools/chrome-devtools-mcp
- https://github.com/GoogleChrome/lighthouse
- https://github.com/dequelabs/axe-core

### Calidad frontend
- https://github.com/storybookjs/storybook
- https://github.com/stylelint/stylelint
- https://github.com/webpro-nl/knip
- https://github.com/w3c/wcag

Verifica la disponibilidad, licencia, seguridad y compatibilidad de cada repositorio antes de utilizarlo.

Investiga también los patrones de diseño y experiencia de usuario de plataformas como Linear, Asana, Monday, ClickUp, Jira, Notion, Airtable y Microsoft Azure DevOps. Utilízalas como referencias de calidad y usabilidad, no para copiar indiscriminadamente sus interfaces. Conserva la identidad propia de GIBO.

## 4. Principios obligatorios de diseño

- Cada elemento debe tener un propósito.
- Cada pantalla debe tener una jerarquía visual clara.
- Cada acción debe estar ubicada donde el usuario espera encontrarla.
- Cada componente debe mantener consistencia con el resto de la aplicación.
- La información importante debe ser fácil de identificar.
- Las funcionalidades relacionadas deben estar agrupadas.
- Los elementos secundarios no deben competir visualmente con los principales.
- El espacio disponible debe aprovecharse correctamente.
- La interfaz debe reducir la carga cognitiva.
- Los procesos deben requerir la menor cantidad razonable de interacciones.
- El diseño debe favorecer la productividad.
- La estética nunca debe perjudicar la funcionalidad.

Evita especialmente: espacios vacíos excesivos; tarjetas innecesariamente grandes; títulos sobredimensionados; botones desproporcionados; exceso de colores; exceso de bordes y sombras; iconos decorativos innecesarios; información repetida; contenedores dentro de contenedores sin justificación; desplazamientos innecesarios; formularios desordenados; tablas difíciles de leer; elementos desalineados; interfaces que parezcan plantillas genéricas generadas por inteligencia artificial; diseños que sacrifiquen información útil por una estética excesivamente minimalista.

## 5. Fase 1 — Comprensión integral de GIBO

Antes de modificar el código: analiza la arquitectura completa del proyecto; identifica todos los módulos y submódulos, todas las rutas, todas las pantallas, todos los componentes compartidos, los roles y perfiles de usuario, los flujos funcionales, las reglas de negocio, las dependencias entre módulos, el sistema de diseño existente, las tecnologías y librerías utilizadas, y las inconsistencias visuales y arquitectónicas.

Genera un inventario completo. No asumas que los módulos visibles en el menú representan la totalidad del aplicativo. Revisa también rutas secundarias, ventanas modales, paneles laterales, formularios, pantallas de detalle y estados especiales.

## 6. Fase 2 — Auditoría visual real

Configura Playwright MCP y Chrome DevTools MCP para navegar e inspeccionar GIBO en ejecución. No realices la auditoría únicamente mediante la lectura del código fuente.

Debes: iniciar la aplicación en un ambiente seguro de desarrollo; navegar por todos los módulos; revisar todas las pantallas; interactuar con sus componentes; evaluar los diferentes roles disponibles; capturar evidencias visuales; identificar errores de consola; inspeccionar dimensiones y estilos; revisar comportamientos dinámicos; comprobar los flujos completos de usuario.

Utiliza usuarios y datos de prueba. Si alguna pantalla no puede evaluarse, documenta el motivo. No inventes resultados ni declares aprobaciones sin evidencia.

## 7. Fase 3 — Sistema de diseño corporativo de GIBO

Construye o perfecciona un sistema de diseño centralizado que gobierne toda la aplicación. Define de manera coherente:

- Identidad visual: paleta principal, colores secundarios, colores semánticos, fondos y superficies, contrastes, estados visuales, identidad corporativa existente.
- Tipografía: familia, tamaños, pesos, alturas de línea, jerarquías, títulos, subtítulos, texto principal, texto secundario, etiquetas, valores numéricos.
- Geometría y distribución: espaciados, márgenes, padding, bordes, radios, sombras, alturas de componentes, anchos, grillas, alineaciones, densidad visual.
- Componentes a estandarizar: botones, inputs, selectores, buscadores, filtros, tablas, tarjetas, indicadores, badges, avatares, tooltips, menús, dropdowns, tabs, modales, paneles laterales, alertas, notificaciones, paginación, breadcrumbs, calendarios, gráficos, barras de progreso, skeletons, estados vacíos.

Centraliza los tokens y estilos utilizando mecanismos compatibles con la arquitectura actual. No permitas que cada módulo tenga su propio sistema de diseño independiente.

## 8. Fase 4 — Estructura global de la aplicación

Revisa y perfecciona: menú lateral (organización de módulos, agrupación por propósito, jerarquía, iconografía, elementos activos, menús desplegables, colapso y expansión, aprovechamiento del espacio, visibilidad según permisos); barra superior (contexto actual, perfil, empresa activa si corresponde, notificaciones, acciones globales, accesos rápidos, distribución); encabezados de página (título, descripción cuando aporte valor, breadcrumb, acciones principales y secundarias, indicadores de contexto, filtros globales); área de contenido (alineaciones consistentes, márgenes uniformes, anchos adecuados, distribución lógica, jerarquía visual, uso eficiente de la pantalla, ausencia de espacios desperdiciados).

La aplicación debe sentirse como un producto unificado, no como una colección de páginas desarrolladas independientemente.

## 9. Fase 5 — Revisión exhaustiva módulo por módulo

Identifica los módulos reales existentes y audítalos individualmente. Presta especial atención a, cuando estén presentes: Inicio y dashboard; Gestión de solicitudes; Triage y priorización; Portafolio; Planificación; Capacidad y asignación de recursos; Ejecución y seguimiento; Administración y configuración; Reportes e indicadores. Esta lista es una referencia funcional: revisa también todos los módulos adicionales encontrados en el proyecto. No crees funcionalidades inexistentes sin autorización.

Criterios por dominio (resumen): priorizar información relevante y pendientes; facilitar registro, consulta, búsquedas y filtros; mostrar estados y responsables; historial y ciclo de vida; criterios de priorización comprensibles; comparación entre iniciativas; bloqueos y requisitos pendientes; acciones según estado y permisos; responsables, fechas, riesgos y dependencias; cronogramas legibles; conflictos; disponibilidad y sobrecargas; capacidad frente a demanda; visualizaciones apropiadas; actualización de tareas, bloqueos, bitácoras; configuraciones agrupadas, prevención de modificaciones accidentales; gráficos con unidades, periodos y contextos.

## 10. Fase 6 — Optimización de tablas

Revisa todas las tablas. Garantiza: encabezados claros; columnas correctamente dimensionadas; alineación según el tipo de dato; densidad adecuada; legibilidad; ordenamiento comprensible; filtros organizados, fáciles de localizar, aplicar, identificar y limpiar; búsqueda accesible; paginación consistente; estados vacíos; indicadores de carga; acciones por registro; acciones masivas cuando ya existan; manejo de textos extensos; visualización de estados; formatos consistentes de fechas y números. Evita que una tabla con pocas columnas ocupe espacio innecesario o que una tabla compleja oculte información importante. Evalúa encabezados fijos, virtualización y columnas fijas cuando el volumen lo justifique.

## 11. Fase 7 — Optimización de formularios

Revisa todos los formularios de creación, edición y configuración. Garantiza: agrupación lógica; orden natural; etiquetas comprensibles; campos obligatorios identificables; validaciones oportunas; mensajes de error específicos; ayudas contextuales; valores predeterminados coherentes con las reglas de negocio; acciones principales y secundarias diferenciadas; confirmaciones para acciones sensibles; prevención de pérdida accidental de información; navegación por teclado; aprovechamiento del espacio horizontal. Evita formularios excesivamente largos, desorganizados o con campos distribuidos sin criterio. No modifiques las validaciones ni las reglas de negocio existentes sin autorización.

## 12. Fase 8 — Estados e interacciones

Revisa todos los estados de cada pantalla y componente: cargando, sin información, error, éxito, advertencia, deshabilitado, seleccionado, hover, focus, sin permisos, sesión expirada, validación incorrecta, procesamiento, datos parciales, operación completada. El usuario siempre debe comprender qué ocurre. Evita pantallas en blanco, errores técnicos incomprensibles, acciones sin retroalimentación y elementos que aparenten ser interactivos cuando no lo son.

## 13. Fase 9 — Experiencia de escritorio

GIBO es principalmente una herramienta empresarial usada desde computadores. Prioriza una experiencia excelente en 1280×720, 1366×768, 1440×900, 1920×1080 y 2560×1440, y verifica diferentes niveles de zoom del navegador. Evalúa aprovechamiento del espacio horizontal y vertical, altura de encabezados, tamaño de componentes, cantidad de información visible, menú lateral, tablas, formularios, modales, paneles laterales, cronogramas, dashboards, desplazamientos y desbordamientos. Evita aplicar patrones móviles a escritorio cuando reduzcan la productividad. Conserva la adaptabilidad a móviles y tabletas según el alcance existente.

## 14. Fase 10 — Arquitectura y calidad frontend

Analiza y optimiza: componentes y estilos duplicados; código innecesario; dependencias sin utilizar; componentes excesivamente complejos; separación de responsabilidades; reutilización; mantenibilidad; escalabilidad; gestión del estado; renderizados innecesarios; solicitudes HTTP duplicadas; manejo de errores; rendimiento de tablas y gráficos; carga de recursos; accesibilidad; consistencia del código. Usa las buenas prácticas del framework actual. No introduzcas nuevas librerías sin justificación técnica. No reescribas completamente componentes funcionales cuando una mejora incremental sea suficiente.

## 15. Fase 11 — Planificación e implementación

Genera una Spec de Kiro con requirements.md, design.md y tasks.md. Organiza la implementación en este orden: 1) inventario y diagnóstico integral; 2) definición del sistema de diseño; 3) optimización de la estructura global; 4) estandarización de componentes compartidos; 5) optimización de tablas; 6) optimización de formularios; 7) rediseño módulo por módulo; 8) optimización de estados e interacciones; 9) accesibilidad y rendimiento; 10) pruebas funcionales; 11) pruebas de regresión visual; 12) revisión integral final.

Realiza los cambios de forma incremental. Después de intervenir cada módulo: ejecuta la aplicación, navega por sus pantallas, realiza pruebas funcionales, captura evidencias, compara el resultado anterior y posterior, corrige inconsistencias y verifica que no se hayan afectado otros módulos. No avances al siguiente módulo mientras existan errores críticos introducidos por los cambios.

## 16. Matriz de evaluación

Califica cada módulo de 0 a 100: calidad visual 20 %; experiencia de usuario 20 %; organización y arquitectura de información 15 %; consistencia del sistema de diseño 15 %; funcionalidad 10 %; aprovechamiento del espacio 10 %; accesibilidad 5 %; rendimiento 5 %. Objetivo: mínimo 95/100 por módulo. Justifica con evidencias verificables. No manipules las calificaciones. Si un módulo no alcanza el estándar, documenta las causas y continúa su optimización cuando sea viable. Ningún módulo puede aprobarse con errores críticos de funcionalidad, accesibilidad, seguridad o permisos.

## 17. Entregables

Carpeta `docs/gibo-frontend-optimization/` con: inventario de módulos y pantallas; diagnóstico inicial; sistema de diseño de GIBO; estándares de componentes; estándares de tablas y formularios; informe individual por módulo; matriz de hallazgos; plan de implementación; evidencias visuales antes y después; resultados de pruebas; matriz de calificaciones iniciales y finales; informe ejecutivo final. Mantén actualizada la documentación durante todo el proceso.

## 18. Restricciones obligatorias

No eliminar funcionalidades existentes. No modificar reglas de negocio. No alterar contratos de APIs. No modificar permisos ni mecanismos de autenticación. No modificar bases de datos sin autorización. No cambiar la identidad corporativa de GIBO sin autorización. No reemplazar el framework actual. No realizar cambios destructivos. No desplegar en producción. No exponer credenciales ni información sensible. No simular resultados de pruebas. No dejar componentes inconsistentes. No introducir errores de regresión. No realizar cambios funcionales bajo el argumento de mejorar el diseño. Si una mejora requiere modificar alguna de estas restricciones, documéntala y solicita autorización.

## 19. Criterios de aceptación final

Finalizado únicamente cuando: el 100 % de los módulos esté inventariado; todas las pantallas tengan un estado de revisión documentado; exista un sistema de diseño centralizado; los componentes mantengan consistencia visual; tablas y formularios estén correctamente organizados; la navegación sea clara e intuitiva; la información sea fácil de comprender; el espacio de pantalla se aproveche correctamente; las acciones estén ubicadas de manera lógica; no existan desbordamientos críticos; los estados de interfaz estén implementados; las funcionalidades existentes continúen operando; los flujos principales hayan sido probados; existan evidencias visuales antes y después; no existan errores críticos abiertos; los bloqueos y limitaciones estén documentados.

## 20. Instrucción final

No quiero una revisión superficial ni únicamente un documento de recomendaciones. Quiero que analices, planifiques, implementes, pruebes, evalúes y perfecciones integralmente GIBO. Actúa con criterio profesional y autonomía dentro de las restricciones. Cuestiona cada decisión visual existente: ¿está correctamente ubicado?, ¿es necesario?, ¿es comprensible?, ¿tiene el tamaño adecuado?, ¿está alineado?, ¿es consistente?, ¿facilita el trabajo del usuario?, ¿existe una mejor manera de presentar esta información? No te conformes con que la aplicación funcione: debe funcionar correctamente, verse profesional y ofrecer una experiencia de usuario sobresaliente.

Comienza con el inventario completo del proyecto, la investigación de referencias y la auditoría visual real. Genera la Spec correspondiente y ejecuta posteriormente el plan de optimización de manera ordenada, módulo por módulo.
