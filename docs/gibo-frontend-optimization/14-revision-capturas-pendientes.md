# 14. Revisión de las capturas pendientes (Ola 0)

Cierra la limitación de [13 §6](13-informe-ejecutivo-diagnostico.md#6-limitaciones) «Capturas sin revisión individual» para las 11 pantallas listadas allí, que incluyen M01 (inicio de sesión y cuenta), M17 (Auditoría y Mis permisos) y M22 (Asistente).

## Cómo se hizo

- Fecha: 2026-12-22. Rama `feat/bl-102-ola-0`, entorno aislado de [herramientas/entorno-aislado.md](herramientas/entorno-aislado.md) (web 3100, API 3101, `AUTH_MODE=dev-header`, datos de `herramientas/datos-prueba`).
- Un script temporal de solo lectura (mismo método que `herramientas/ejecutor-auditoria-visual.mjs`: actor en `localStorage.actorId`, tema claro, 1440×900, indicador de Next oculto) capturó cada pantalla y ejecutó axe-core con las etiquetas WCAG 2.0 A/AA, 2.1 AA y 2.2 AA. Cada captura se revisó una por una.
- Actor por pantalla: jefe, salvo Mis permisos (líder, para ver una matriz con permitidos y no permitidos) y SMTP, Tokens y Agentes de IA (administrador, que es quien tiene el módulo).
- Las capturas no se versionan (son de Windows y de una sola corrida); se regeneran con el mismo procedimiento.
- Severidad según [08](08-matriz-de-hallazgos.md) (criterios de severidad al inicio). Los hallazgos nuevos se proponen al final de 08 sin renumerar los existentes.

## Resultado por pantalla

| Módulo | Pantalla (ruta, actor) | Revisada | axe | Resultado |
| --- | --- | --- | --- | --- |
| M01 | Inicio de sesión (`/login`, sin actor) | Sí | Sin infracciones | Formulario centrado, conforme a marca. En `dev-header` la página se muestra dentro del menú lateral con el aviso «Elige un usuario…»: es el modo de desarrollo, no el de producción (`jwt`), que no se pudo evaluar (13 §6). Sin hallazgo nuevo. |
| M01 | Recuperar contraseña (`/olvide-contrasena`, sin actor) | Sí | Sin infracciones | Sin hallazgo. |
| M01 | Mi perfil (`/perfil`, jefe) | Sí | Sin infracciones | La barra superior dice «Workspace › Demanda» en una pantalla de cuenta: confirma H-007. |
| M01 | Cambiar contraseña (`/cambiar-contrasena`, jefe) | Sí | Sin infracciones | El formulario obligatorio se muestra dentro del menú completo y con la barra «Workspace › Demanda»; en `jwt` el bloqueo real lo aplica la API. Se propone **HP-01** (baja). |
| M17 | Auditoría (`/gobierno/auditoria`, jefe) | Sí | Sin infracciones | Tabla densa y legible, paginación visible. El campo «Código del objeto» corta su texto de ejemplo («PRY-00»). Se propone **HP-02** (baja). |
| M17 | Mis permisos (`/gobierno/mis-permisos`, líder) | Sí | Sin infracciones | Roles, alcance y acciones permitidas y no permitidas con «Lo hace: …». Sin hallazgo. |
| M15 | Documentos (`/activos/documentos`, jefe) | Sí | Sin infracciones | Tabla con código, versión y estado claros. La barra superior dice «Workspace › Demanda»: confirma H-007 en M15. |
| M19 | Procesos (`/administracion/procesos`, jefe) | Sí | Sin infracciones | Sin hallazgo. El nombre largo del área E2E se trunca con puntos suspensivos, comportamiento esperado. |
| M19 | Solicitantes (`/administracion/solicitantes`, jefe) | Sí | Sin infracciones | Filtro «Sin correo», estados y acciones por fila consistentes. Sin hallazgo. |
| M19 | Documentos de cierre (`/administracion/documentos-cierre`, jefe) | Sí (segunda captura) | Sin infracciones | La primera captura, tras 10 s, solo mostraba el esqueleto de carga; la pantalla completa tardó 23,8 s en `next dev`. El bloque «¿Cómo se calcula?» usa el triángulo nativo de `<details>`, distinto del resto de acordeones (chevrón). Se propone **HP-03** (baja) para la carga, a medir en `next build` antes de confirmarla, y **HP-04** (baja) para el acordeón. |
| M20 | Configuración SMTP (`/administracion/configuracion-smtp`, administrador) | Sí | Sin infracciones | La tabla «Administradores del sistema» no cabe en su tarjeta a 1440×900: la columna «Administrador» queda cortada («Administr») junto con su interruptor. Se propone **HP-05** (media). |
| M20 | Tokens de acceso (`/administracion/tokens-acceso`, administrador) | Sí | Sin infracciones | El filtro de estado es un `<select>` nativo, distinto del `Select` del sistema de diseño que usan Auditoría y Documentos. Se propone **HP-06** (baja). |
| M20 | Agentes de IA (`/administracion/ia`, administrador) | Sí | Sin infracciones | La tarjeta «Llamadas de IA» trunca «Entrada 0 · Salid…» con espacio libre en la fila; mismo patrón que H-023. Se propone **HP-07** (baja). |
| M22 | Asistente (`/asistente` y `/asistente/nueva`, jefe) | Sí | Sin infracciones | Sin IA configurada muestra el aviso «El asistente no está disponible» y deshabilita el envío: estado correcto. La barra superior dice «Workspace › Demanda»: confirma H-007 en M22. No se pudo evaluar una conversación real (sin modelo configurado, 13 §6). |

Las 11 pantallas de 13 §6 quedan revisadas; ninguna queda sin estado. axe no encontró infracciones en ninguna de las 15 capturas.

## Ajuste propuesto a las notas (no aplicado)

Las notas de [09](09-matriz-de-calificaciones-iniciales.md) no se cambian en esta ola (se recalculan en la ola 7). Propuesta para entonces:

- Retirar la «base 88» por captura sin revisión en M01, M15, M17, M19, M20 y M22, porque ya están revisadas.
- Contar H-007 también en M15 y M22.
- Aplicar las restas de HP-01 a HP-07 si se aceptan en 08.
