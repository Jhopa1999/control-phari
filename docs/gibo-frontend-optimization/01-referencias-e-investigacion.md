# 01 · Referencias e investigación

Estado: verificado el 2026-12-22. Alcance: secciones 3 y 20 del [encargo original](00-encargo-original.md).

> Contenido parafraseado por restricciones de licencia. Ninguna fuente se copia: se resume con palabras propias y se enlaza. No se incorpora código ni texto de terceros al repositorio.

## 1. Cómo se usa cada fuente

Tres categorías:

- **Lectura**: se consulta como conocimiento y se parafrasea. No se instala ni se copia.
- **Auditoría**: herramienta que se ejecuta para producir evidencia (capturas, hallazgos, reportes). No entra a las dependencias de la aplicación.
- **Propuesta futura**: mejora que requiere decisión del usuario y cambio en `package.json`. No se ejecuta en este encargo.

Restricciones de partida: no se instalan librerías nuevas en `apps/`, no se modifica el `package.json` de la aplicación y no se ejecuta ningún script de terceros sin leerlo antes.

## 2. Verificación de repositorios

Datos obtenidos con la API de GitHub (`gh api repos/<repo>`) el 2026-12-22: licencia declarada, archivado y fecha del último push.

| Repositorio | Licencia | Archivado | Último push | Uso |
|-------------|----------|-----------|-------------|-----|
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | MIT | No | 2026-12-22 | Lectura |
| [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) | MIT | No | 2026-10-05 | Lectura (lista de verificación propia) |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | **Sin licencia declarada** | No | 2026-12-11 | Solo lectura y paráfrasis |
| [mistyhx/frontend-design-audit](https://github.com/mistyhx/frontend-design-audit) | MIT | No | 2026-03-11 | Lectura (método de auditoría) |
| [carbon-design-system/carbon](https://github.com/carbon-design-system/carbon) | Apache-2.0 | No | 2026-12-22 | Lectura |
| [ant-design/ant-design](https://github.com/ant-design/ant-design) | MIT | No | 2026-12-22 | Lectura |
| [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) | Apache-2.0 | No | 2026-12-21 | Auditoría |
| [microsoft/playwright](https://github.com/microsoft/playwright) | Apache-2.0 | No | 2026-12-22 | Auditoría (ya en el repositorio) |
| [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) | BSD-3-Clause | No | 2026-12-21 | Auditoría con telemetría desactivada |
| [GoogleChrome/lighthouse](https://github.com/GoogleChrome/lighthouse) | Apache-2.0 | No | 2026-12-22 | Auditoría puntual con `npx` |
| [dequelabs/axe-core](https://github.com/dequelabs/axe-core) | MPL-2.0 | No | 2026-12-21 | Auditoría (ya en el repositorio vía `@axe-core/playwright`) |
| [storybookjs/storybook](https://github.com/storybookjs/storybook) | MIT | No | 2026-12-21 | Propuesta futura |
| [stylelint/stylelint](https://github.com/stylelint/stylelint) | MIT | No | 2026-12-20 | Propuesta futura |
| [webpro-nl/knip](https://github.com/webpro-nl/knip) | ISC | No | 2026-12-21 | Auditoría puntual con `npx` y propuesta de CI |
| [w3c/wcag](https://github.com/w3c/wcag) | W3C Document License (la API reporta `NOASSERTION`) | No | 2026-12-20 | Lectura |

Ningún repositorio está archivado y todos tienen actividad de las últimas semanas, salvo `frontend-design-audit` (marzo de 2026, proyecto pequeño de 110 estrellas) y `web-interface-guidelines` (octubre de 2026). Ambos son documentos de reglas que no dependen de mantenimiento continuo.

### 2.1 Riesgos y decisión por repositorio

**ui-ux-pro-max-skill** (MIT, activo). Es una skill para agentes con datos de búsqueda local (estilos, paletas, tipografías, guías de UX, gráficos) y un script en Python (`scripts/search.py`). Su prioridad de reglas coloca primero accesibilidad e interacción y último los gráficos. Riesgos: sus paletas y estilos son genéricos y empujan hacia el aspecto de «plantilla generada por IA» que el encargo prohíbe; el script Python no se ha revisado. Decisión: **lectura**. No se instala como skill ni se ejecuta el script. Se toman como conocimiento las categorías de revisión (contraste, objetivos táctiles, formularios, navegación, gráficos accesibles). Los colores y tipografías los define la marca GIBO (`.kiro/steering/25-marca-gibo.md`), no esta skill.

**vercel-labs/web-interface-guidelines** (MIT). Lista breve de reglas para interfaces web: accesibilidad, foco, formularios, animación, tipografía, manejo de contenido largo, rendimiento, estado en la URL, localización y copy. Riesgo: es una guía pensada para el estilo de Vercel y para React/Tailwind; algunas reglas son de preferencia (por ejemplo, la capitalización de títulos en inglés) y no aplican al español. Decisión: **lectura**; se convierte en lista de verificación propia de GIBO (sección 4.1). No se instala el comando.

**vercel-labs/agent-skills** (sin licencia). Sin licencia, el contenido queda con todos los derechos reservados por defecto. Decisión: **solo lectura y paráfrasis**. No se copia texto, no se copian archivos de skill ni se instalan en el repositorio. Cualquier idea que se adopte se reformula y se cita el enlace. No se revisó su contenido a fondo porque no se necesita para el encargo; se deja constancia de que no es fuente directa de ningún artefacto.

**mistyhx/frontend-design-audit** (MIT). Skill de Claude Code que audita una interfaz contra 15 principios de usabilidad (visibilidad del estado, consistencia, prevención de errores, reconocimiento antes que recuerdo, accesibilidad, perceptibilidad, tolerancia, entre otros) y califica cada hallazgo con severidad de 0 a 4. Riesgo: su flujo termina implementando cambios automáticamente, lo que choca con la restricción de no hacer cambios funcionales bajo el argumento del diseño. Decisión: **lectura del método**. GIBO adopta la escala de severidad de 0 a 4 y la agrupación por principio para la matriz de hallazgos, y no ejecuta la skill ni su modo «quick» o «improve».

**carbon-design-system/carbon** (Apache-2.0). Sistema de IBM, muy útil para productos densos de datos. Decisión: **lectura**. No se adopta el paquete ni sus tokens. Detalles en la sección 4.2.

**ant-design/ant-design** (MIT). Biblioteca y especificación de patrones para productos empresariales. Decisión: **lectura**. No se adopta la biblioteca (duplicaría componentes de Radix y shadcn/ui ya presentes) ni su estética. Detalles en la sección 4.3.

**microsoft/playwright-mcp** (Apache-2.0; `@playwright/mcp` 0.0.88). Servidor MCP para que un agente navegue la aplicación con Playwright. Riesgos: puede ejecutar acciones en cualquier página abierta, así que debe apuntar solo al entorno local con datos de prueba. Decisión: **auditoría**. Se configura fuera del repositorio (configuración del IDE), con navegador aislado y sin credenciales reales, y se fija la versión.

**microsoft/playwright** (Apache-2.0). Ya forma parte del repositorio (`@playwright/test` en el `package.json` raíz y `npm run test:e2e` en `apps/web`). Decisión: **auditoría**. Se reutiliza para capturas y pruebas, sin cambiar versiones.

**ChromeDevTools/chrome-devtools-mcp** (BSD-3-Clause; 1.17.0). Da al agente acceso a DevTools: consola, red, rendimiento, estilos. Riesgos: envía estadísticas de uso y consulta datos CrUX de forma predeterminada, y expone el contenido del navegador al agente. Decisión: **auditoría** con `--no-usage-statistics` y `--no-performance-crux`, contra `localhost` únicamente y con un perfil de navegador desechable.

**GoogleChrome/lighthouse** (Apache-2.0). Mide rendimiento, accesibilidad, buenas prácticas y SEO. Riesgo: los resultados en modo desarrollo de Next.js no representan producción, y la nota de accesibilidad cubre solo una parte de WCAG. Decisión: **auditoría puntual** con `npx lighthouse` contra una compilación de producción local, sin añadir el paquete al `package.json`. Los resultados se citan como evidencia parcial.

**dequelabs/axe-core** (MPL-2.0). Motor de accesibilidad automatizado, ya presente mediante `@axe-core/playwright` 4.14.0. La licencia MPL-2.0 exige publicar los cambios hechos a sus propios archivos; usarlo como dependencia de desarrollo sin modificarlo no impone obligaciones adicionales. Riesgo: detecta solo una fracción de los problemas de accesibilidad, por lo que no sustituye la revisión manual de teclado y foco. Decisión: **auditoría**, apoyada en las dependencias ya instaladas.

**storybookjs/storybook** (MIT). Catálogo de componentes aislados con pruebas visuales. Riesgo: añade una cadena de herramientas grande (decenas de dependencias) sobre Next.js 16 y Tailwind 4 que habría que validar. Decisión: **propuesta futura**. Justificación: el encargo pide regresión visual por módulo, pero Playwright con capturas ya la cubre sin dependencias nuevas. Se reconsidera cuando el catálogo de componentes compartidos se estabilice.

**stylelint/stylelint** (MIT). Linter de CSS. Riesgo: con Tailwind 4 la mayor parte del estilo vive en clases de utilidad y en `@theme`, donde Stylelint aporta poco y exige configuración propia. Decisión: **propuesta futura**, solo si se confirma un volumen de CSS manual que lo justifique. Alternativa sin dependencias: una prueba que busque colores hexadecimales sueltos en `apps/web/src`.

**webpro-nl/knip** (ISC). Detecta archivos, dependencias y exportaciones sin uso. Riesgo: en monorepos con Next.js produce falsos positivos si no se configuran los puntos de entrada. Decisión: **auditoría puntual** con `npx knip` en modo de solo informe, revisando los resultados a mano. La integración en CI queda como propuesta futura.

**w3c/wcag** (W3C Document License). Fuente de los criterios de éxito de WCAG 2.2. Riesgo: la licencia de documentos W3C permite redistribuir con atribución pero no modificar el texto normativo. Decisión: **lectura**. Los hallazgos citan el número del criterio y enlazan a la especificación en [w3.org/TR/WCAG22](https://www.w3.org/TR/WCAG22/), sin reproducirla.

### 2.2 Compatibilidad con el stack de GIBO

- Stack actual (de `apps/web/package.json`): Next.js 16.4.3, React 19.3.0, Tailwind CSS 4.3.3, componentes de Radix, `lucide-react`.
- Las herramientas de auditoría (Playwright, DevTools, Lighthouse, axe-core, knip) son independientes del framework y se ejecutan sobre la aplicación en marcha o sobre el código, sin integrarse en él.
- Las bibliotecas de componentes (Carbon, Ant Design) quedan descartadas como dependencia: GIBO ya tiene su capa de componentes y su marca.
- Compatibilidad pendiente de comprobar al ejecutar la auditoría: versión de Node requerida por `@playwright/mcp` y `chrome-devtools-mcp` frente a la del equipo. No se afirma compatibilidad sin esa prueba.

## 3. Reglas de seguridad para herramientas de terceros

1. Los servidores MCP se configuran fuera del repositorio y no guardan credenciales en Git.
2. Navegación solo contra `localhost` o el stack de desarrollo, con usuarios y datos de prueba.
3. Versiones fijas (no `latest`) al registrar la configuración en la documentación.
4. DevTools MCP con telemetría y consultas CrUX desactivadas.
5. Ningún script descargado se ejecuta sin leerlo. Ninguna skill de terceros se instala en `.kiro/` ni en `.claude/` del repositorio.
6. `npx` solo para herramientas de la tabla con uso «auditoría puntual», anotando versión y resultado.

## 4. Conocimiento extraído de las guías

Cada punto es una paráfrasis. La columna «Decisión» indica qué se adopta para GIBO; las preguntas de la sección 20 se aplican en la sección 6.

### 4.1 Vercel Web Interface Guidelines

Fuente: [web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines).

| Tema | Idea (parafraseada) | Decisión para GIBO |
|------|---------------------|--------------------|
| Accesibilidad | Botones solo con icono necesitan nombre accesible; usar etiquetas, elementos semánticos y botón para acciones y enlace para navegación | Adoptar como criterio de revisión por pantalla |
| Foco | El foco visible nunca se elimina sin reemplazo; usar `:focus-visible`; los elementos fijos no deben tapar el elemento enfocado | Adoptar |
| Formularios | Errores junto al campo y foco en el primer error; no bloquear el pegado; avisar antes de abandonar con cambios sin guardar; el botón de envío no se deshabilita antes de empezar | Adoptar, verificando que no cambie validaciones existentes |
| Estado en la URL | Filtros, pestañas y paginación reflejados en la URL | Adoptar donde ya exista filtrado; no crear rutas nuevas |
| Acciones destructivas | Confirmación o ventana para deshacer | Adoptar |
| Contenido largo | Truncar o envolver texto, evitar desbordes en contenedores flexibles, tratar vacíos | Adoptar para tablas y tarjetas |
| Rendimiento | Virtualizar listas largas (referencia: más de 50 elementos) | Evaluar solo si el volumen real lo justifica |
| Números | Cifras tabulares en columnas numéricas | Adoptar |
| Localización | Formatear fechas y números con las utilidades de internacionalización | Adoptar si ya hay formatos propios; verificar consistencia |
| Movimiento | Respetar la preferencia de movimiento reducido; no usar `transition: all` | Adoptar |
| Copy | Mensajes de error con el siguiente paso; etiquetas de botón específicas | Adoptar en español |

No aplica: la capitalización de títulos (regla del inglés) y las reglas táctiles para móvil, que no tienen prioridad en una herramienta de escritorio.

### 4.2 Carbon

Fuentes: [Data table (uso)](https://www.carbondesignsystem.com/components/data-table/usage/).

- Cinco alturas de fila (24, 32, 40, 48 y 64 px). La altura intermedia es la predeterminada. La más alta solo se justifica con filas de dos líneas de contenido.
- La cabecera, la barra de herramientas, la barra de acciones por lote y la paginación comparten la altura de las filas para mantener la alineación.
- La barra de herramientas de la tabla reserva su espacio para acciones globales (búsqueda, filtros, ajustes, exportar), con un máximo de cinco acciones visibles; el resto va en un menú.
- Los títulos de columna son de una o dos palabras; si no caben, se truncan y el texto completo aparece en un tooltip.
- Al seleccionar filas aparece una barra de acciones por lote y se desactivan las acciones de fila mientras dure.
- Si una fila tiene menos de tres acciones, se muestran como iconos y no en un menú desplegable.
- La tabla debe ocupar el área principal con el mayor ancho posible y no anidarse dentro de otras tablas o contenedores pequeños.
- Mientras carga, usa esqueletos y no indicadores giratorios.
- El resaltado de fila al pasar el cursor se mantiene aunque la fila no sea interactiva, porque ayuda a seguir la fila.

Decisión: adoptar la idea de **densidad con tamaños acotados** y **alineación de altura entre tabla, barra y paginación**. No adoptar tokens ni componentes de Carbon.

### 4.3 Ant Design

Fuentes: [Data List](https://ant.design/docs/spec/data-list), [Form Page](https://ant.design/docs/spec/research-form), [índice de patrones](https://ant.design/docs/spec/overview).

- Objetivos de una lista: que se pueda recorrer con la vista y que se encuentre rápido un objeto.
- Distingue tabla (matriz para comparar en horizontal y vertical sin entrar al detalle), lista y lista de tarjetas.
- Trata aparte búsqueda, paginación, navegación al detalle, operaciones por lote, barra de herramientas y estado vacío.
- Un patrón de plantillas por tipo de página (formulario, panel de trabajo, lista, resultado, excepción, detalle) que enseña a descomponer tareas y organizar la disposición.
- Principios de composición: proximidad, alineación, contraste y repetición; y principios de interacción como «mantenerse en la página» y «reaccionar de inmediato».

Decisión: adoptar el **catálogo de tipos de página** como base para clasificar las pantallas de GIBO (listado, detalle, formulario, panel, resultado/excepción) y los principios de proximidad y alineación como criterios de revisión. No adoptar la biblioteca.

### 4.4 Frontend Design Audit

Fuente: [frontend-design-audit](https://github.com/mistyhx/frontend-design-audit).

- Evalúa contra 15 principios y califica cada hallazgo en una escala de 0 (cosmético) a 4 (catástrofe), citando el principio afectado.
- Sigue el orden descubrir, evaluar, informar, implementar y verificar. Establece primero los tokens y luego aplica las correcciones a través de ellos.
- Destaca también las fortalezas de la interfaz, no solo los defectos.

Decisión: adoptar la **escala de severidad y el registro de fortalezas** en la matriz de hallazgos. El paso de implementación sigue el plan de GIBO, no el de la skill.

### 4.5 UI UX Pro Max

Fuente: [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill).

- Ordena las categorías de revisión por impacto: accesibilidad, interacción, rendimiento, estilo, diseño adaptable, tipografía y color, animación, formularios, navegación y gráficos.
- Insiste en tokens semánticos de color en lugar de valores sueltos, etiquetas visibles en lugar de solo marcadores de posición, y gráficos que no dependan solo del color.

Decisión: usar su **orden de prioridades** como contraste del nuestro. No usar sus paletas ni estilos, y no ejecutar su script.

### 4.6 Plataformas de referencia

Se usan como referencia de uso, no de aspecto.

| Plataforma | Patrón observado (paráfrasis) | Fuente | Aplicación a GIBO |
|------------|-------------------------------|--------|-------------------|
| Linear | Opciones de visualización por vista: agrupar, subagrupar, ordenar y elegir qué propiedades se muestran; se guardan como preferencia personal o como valor predeterminado del espacio de trabajo. La cabecera del grupo queda fija al desplazarse | [Display options](https://linear.app/docs/display-options) | Separar «qué filtro aplico» de «qué columnas veo»; recordar la preferencia por usuario |
| Notion | Una misma base de datos se ve como tabla, tablero, línea de tiempo, calendario, lista o gráfico; cada vista guarda sus propios filtros, orden y agrupación; los registros se abren en panel lateral, ventana central o página completa | [Views, filters, sorts & groups](https://www.notion.com/help/views-filters-and-sorts) | Abrir detalle en panel lateral para no perder el contexto de la lista, donde ya exista ese patrón |
| Azure DevOps | El tablero refleja el flujo real, con pocas columnas pero todos los traspasos; límites de trabajo en curso señalados en rojo al excederse; alta rápida de elementos escribiendo un título; filtros por responsable, etiqueta o texto | [Kanban quickstart](https://learn.microsoft.com/en-us/azure/devops/boards/boards/kanban-quickstart?view=azure-devops) | Resaltar sobrecarga de capacidad con un indicador, sin añadir reglas nuevas |
| Jira | Vista de lista con edición en línea, selección múltiple, agrupación, filtro por consulta avanzada y vistas guardadas; el diseño de la ficha del elemento admite campos configurables | [Prioritize work with List view](https://community-link.atlassian.com/learning/lesson/prioritize-work-with-the-list-view-in-jira) y [Configurar el diseño del elemento](https://support.atlassian.com/jira-cloud-administration/docs/configure-issue-layout) | Referencia para listados con acciones masivas; no se añaden lenguajes de consulta |
| Asana | Filtros rápidos sugeridos más filtro avanzado, y filtros y orden guardables por pestaña de vista; visibilidad y orden de campos personalizados definidos por vista | [List view](https://help.asana.com/s/article/list-view) y [Filtrar y ordenar campos](https://help.asana.com/hc/en-us/articles/23064450010139-Filtering-and-sorting-custom-fields) | Filtros frecuentes como atajos visibles y el resto en un panel |
| Monday | Tablero con columnas por tipo de dato (estado, fecha, persona), agrupación por cualquier columna y filtros rápidos o avanzados | [Group your board by anything](https://support.monday.com/hc/en-us/articles/4452237638546-Group-your-board-by-anything) y [Advanced board filters](https://support.monday.com/hc/en-us/articles/25722908508946-Advanced-board-filters) | Columna de estado con color y texto, nunca solo color |
| ClickUp | Muchas vistas (lista, tablero, calendario, Gantt, carga de trabajo) con barra de vistas personalizable; la vista de carga compara tiempo planificado frente a registrado | [Intro to views](https://help.clickup.com/hc/en-us/articles/6329880717719-Intro-to-views) y [Customize Workload view](https://help.clickup.com/hc/en-us/articles/30799933602327-Customize-your-Workload-view) | Mostrar capacidad frente a demanda con ambas cifras y su unidad |
| Airtable | La barra de herramientas de la vista concentra ocultar campos, filtrar, agrupar, ordenar y colorear; las vistas pueden ser colaborativas, personales o bloqueadas | [Create custom views of your data](https://www.airtable.com/guides/build/create-custom-views-of-data) | Barra de herramientas uniforme sobre cada tabla, en el mismo orden |

Limitación: las ayudas de Asana, ClickUp y Monday se leyeron a través de fragmentos de búsqueda, porque sus páginas bloquearon la descarga directa. Para esas tres plataformas el resumen se apoya solo en esos fragmentos. Las demás se leyeron en la página.

## 5. Patrones que GIBO adopta, adapta o descarta

| Patrón | Resultado | Motivo |
|--------|-----------|--------|
| Barra de herramientas uniforme sobre cada tabla (búsqueda, filtros, columnas, exportar) | Adoptar | Aparece en Carbon, Airtable y Jira; reduce la variación entre módulos |
| Tamaños de densidad acotados y alineados | Adaptar | Dos densidades como máximo, para no crear otro sistema de diseño |
| Detalle en panel lateral | Adaptar | Solo donde la lista ya tiene un detalle; sin crear funciones nuevas |
| Vistas guardadas por usuario | Descartar por ahora | Implica persistencia nueva; se registra como propuesta |
| Lenguaje de consulta (JQL) | Descartar | Funcionalidad nueva ajena a la tarea |
| Tableros arrastrables con límites WIP | Descartar | Cambia flujos y reglas de negocio |
| Cambio de biblioteca de componentes | Descartar | Prohibido reemplazar el framework y sin justificación técnica |
| Estética de plantilla (degradados, tarjetas grandes, iconos decorativos) | Descartar | Prohibido por la sección 4 del encargo |

## 6. Preguntas de la sección 20 aplicadas al material

Cada patrón de la sección 5 se somete a las mismas preguntas antes de adoptarlo. En la auditoría de cada pantalla se aplican a cada elemento visible.

| Pregunta | Cómo se responde con evidencia |
|----------|-------------------------------|
| ¿Está correctamente ubicado? | Se compara con el patrón de las plataformas de la sección 4.6 y con el lugar donde el usuario de GIBO lo espera según la pantalla |
| ¿Es necesario? | Se verifica si la información está repetida en otro lugar de la misma vista |
| ¿Es comprensible? | Se revisa el texto de etiquetas y errores sin contexto adicional, en español |
| ¿Tiene el tamaño adecuado? | Se mide en el navegador (alto de fila, botones, títulos) contra la densidad elegida |
| ¿Está alineado? | Se inspeccionan bordes y rejilla en las resoluciones del encargo |
| ¿Es consistente? | Se contrasta con el mismo componente en otros módulos |
| ¿Facilita el trabajo del usuario? | Se cuentan clics y desplazamientos del flujo, antes y después |
| ¿Existe una mejor manera de presentarlo? | Se documenta la alternativa descartada y por qué |

## 7. Identidad de GIBO

- Ninguna fuente aporta colores, tipografías, logotipo ni composición. La marca sigue `.kiro/steering/25-marca-gibo.md`.
- Los patrones adoptados cambian estructura y densidad, no identidad.
- Cualquier cambio de identidad corporativa requiere autorización expresa del usuario (restricción 18 del encargo).
- Las vistas nuevas o rediseñadas se especifican visualmente con el agente `disenador` antes de implementarse, según `.kiro/steering/00-estandar-portales`.

## 8. Propuestas futuras (requieren autorización)

| Propuesta | Beneficio | Costo y riesgo | Estado |
|-----------|-----------|----------------|--------|
| Storybook para componentes compartidos | Catálogo vivo y pruebas visuales aisladas | Varias dependencias nuevas; validar con Next.js 16 y Tailwind 4 | Pendiente de decisión |
| Stylelint | Detectar CSS inconsistente | Poco CSS manual con Tailwind 4; configuración propia | Pendiente de decisión |
| Knip en CI | Detectar dependencias y exportaciones sin uso de forma continua | Falsos positivos hasta configurar entradas | Pendiente de decisión |
| Lighthouse en CI | Control de rendimiento por versión | Resultados variables; requiere compilación de producción | Pendiente de decisión |
| Vistas guardadas por usuario | Productividad | Requiere persistencia y cambio de API | Pendiente de decisión |

## 9. Fuentes

- Repositorios: los quince enlaces de la sección 2.
- [Carbon, Data table](https://www.carbondesignsystem.com/components/data-table/usage/)
- [Ant Design, Overview](https://ant.design/docs/spec/overview), [Data List](https://ant.design/docs/spec/data-list), [Form Page](https://ant.design/docs/spec/research-form)
- [Linear, Display options](https://linear.app/docs/display-options)
- [Notion, Views, filters, sorts & groups](https://www.notion.com/help/views-filters-and-sorts)
- [Azure Boards, Kanban quickstart](https://learn.microsoft.com/en-us/azure/devops/boards/boards/kanban-quickstart?view=azure-devops)
- Jira, Asana, Monday, ClickUp y Airtable: enlaces de la tabla 4.6.
- [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Contenido parafraseado por restricciones de licencia.
