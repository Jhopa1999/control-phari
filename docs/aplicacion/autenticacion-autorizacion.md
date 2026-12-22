# Autenticación y autorización

> Documento generado a partir del código. Mantener sincronizado con los cambios en `apps/api` y `apps/web`.

La identidad y el control de acceso viven en el backend (`apps/api/src/modules/auth` y
`apps/api/src/modules/grant`). El frontend solo filtra el menú de forma cosmética; el
servidor es siempre quien decide.

## Modos de autenticación

El modo se configura por la variable de entorno `AUTH_MODE` (`apps/api/.../auth/
dev-actor.resolver.ts`):

- **`dev-header`** (desarrollo): la identidad llega en el header `X-Actor-Id` con el
  `identifier` del usuario. El endpoint `GET /dev/actors` lista los usuarios activos
  para el selector de desarrollo; fuera de este modo responde `404`.
- **`jwt`** (autenticación real): el usuario obtiene un token con
  `POST /auth/login` (identifier + contraseña, verificada contra `User.passwordHash`
  con bcrypt). El token viaja en el header `Authorization: Bearer <token>`.

### Límite de intentos y auditoría de fallos (decisión D1)

- **Login:** con 5 fallos en 15 minutos para un mismo identificador, o 30 desde una
  misma IP, `POST /auth/login` responde `429` («Demasiados intentos fallidos.
  Inténtalo de nuevo en N minutos.») con `Retry-After` en segundos, **antes** de
  comprobar la contraseña: no revela si el usuario existe ni si la contraseña era
  correcta. Un login correcto borra los fallos del identificador.
- **Recuperar contraseña:** 3 solicitudes por hora por identificador (ver abajo).
- **Gestionable desde Maestras:** maestra `AUTH_PARAM` (`LOGIN_MAX_ATTEMPTS`,
  `LOGIN_WINDOW_MINUTES`, `LOGIN_MAX_PER_IP`, `FORGOT_MAX_ATTEMPTS`,
  `FORGOT_WINDOW_MINUTES`; valor en la etiqueta), sembrada por la migración
  `20261117090000_auth_param_catalog_seed`. Valores ausentes o inválidos usan los de
  D1, definidos en el código.
- **Política de contraseñas (D20):** al cambiar, restablecer o activar, la contraseña
  nueva debe tener la longitud mínima vigente (`AUTH_PARAM`/`PASSWORD_MIN_LENGTH`, 10 por
  defecto, piso de 8 en el código) y no ser una contraseña común (maestra
  `PASSWORD_COMMON`). Ambas se editan en Maestras y las siembra la migración
  `20261125090000_password_policy_params`. `GET /auth/password-policy` (pública) devuelve
  solo el mínimo. No invalida contraseñas existentes: el login no la consulta.
- **Auditoría:** cada fallo de login deja un `AuditEvent` `LOGIN_FAILED` sobre `USER`
  con `after = { reason, ip, blocked }` (`reason`: `USUARIO_INEXISTENTE`,
  `USUARIO_INACTIVO`, `SIN_CONTRASENA` o `CONTRASENA_INCORRECTA`). Con usuario
  conocido, `actorUserId` y `objectId` son el usuario; con identificador inexistente,
  `objectId = identificador:<huella>` y nunca el texto escrito.
- **Contadores en memoria** de la única instancia `api` de `compose.prod.yaml`: se
  reinician con la API y no se comparten entre réplicas (ver `modulos-backend.md`).
- La web expone `Retry-After` por CORS (`exposedHeaders`) y muestra el aviso
  «Demasiados intentos fallidos.» con cuenta regresiva en el botón.

### Destino tras iniciar sesión

Sin un `next` seguro en la URL, el login y el autologin de reset o activación llevan a
la pantalla de inicio que corresponde al rol (`getDefaultHomeHref` en
`apps/web/src/lib/navigation.ts`): el Panel del área si el rol tiene `dashboard` y, si
no (por ejemplo, el administrador), la primera pantalla visible de su menú.

El `CurrentUserGuard` es el único punto que conoce el request HTTP: según el modo lee
`Authorization` (jwt) o `X-Actor-Id` (resto) y pasa el valor crudo al *resolver*. La
carga del actor y sus grants (`load-actor.ts`) es **común a ambos modos**, de modo que
la lógica de autorización no se duplica entre modos de autenticación.

## Sesión del navegador: cookie `HttpOnly` (modo `jwt`)

Diseño y decisiones: `docs/design/sesion-cookie-httponly.md`. Cierra BL-013 y BL-017.

El navegador ya **no guarda el token** (ni `authToken` ni `authUser` en `localStorage`).
`POST /auth/login` y `POST /auth/reset-password` (autologin) siguen devolviendo
`accessToken` en el cuerpo (lo usan Bearer, MCP y scripts; la web lo descarta) y además
emiten la cookie de sesión:

| Atributo | Valor |
| --- | --- |
| Nombre | `portal_session` (contiene el mismo JWT) |
| `HttpOnly` | Sí: JavaScript no puede leerla |
| `SameSite` | `Lax` |
| `Path` | `/` (sin `Domain`) |
| `Max-Age` | `exp` del JWT − ahora (misma vida que el token, `JWT_EXPIRES_IN`, 8 h por defecto). No hay refresco |
| `Secure` | Según `COOKIE_SECURE` (ver abajo) |

`COOKIE_SECURE` admite `auto` (por defecto), `true` o `false`. Con `auto` la cookie lleva
`Secure` solo si la petición llegó por https: la API fija `trust proxy`
(`loopback, linklocal, uniquelocal`) y lee `X-Forwarded-Proto` del nginx. Así funciona en
producción (https) y en el stack por red / `localhost` (http) sin editar `.env.production`.
Un valor desconocido se trata como `auto` y se avisa al arrancar.

**Cierre de sesión:** `POST /auth/logout` (público, `204`, idempotente) borra la cookie con
los mismos atributos de emisión. Si la petición trae la cookie, exige la cabecera CSRF
(`403` si falta). No revoca tokens: un JWT copiado sigue siendo válido hasta `exp`.

**Guard (`CurrentUserGuard`) en modo `jwt`:**

1. Si llega `Authorization`, se usa como Bearer (no se cae a la cookie si es inválido: `401`).
2. Si no, se lee la cookie `portal_session`; en `POST/PUT/PATCH/DELETE` se exige antes la
   cabecera `X-Portal-Csrf: 1` (`403 Forbidden` si falta).
3. Si no hay ninguna, `401`.

El guard deja en la petición el origen de la identidad (`authSource`: `bearer`, `cookie` o
`dev-header`) y el `Bearer <token>` normalizado, que el asistente reenvía al MCP.

**CSRF:** `SameSite=Lax` más la cabecera propia `X-Portal-Csrf: 1`, obligatoria solo cuando
la identidad vino por cookie y el método es de escritura. Bearer no la necesita (el navegador
no lo adjunta solo). Los `GET` no la exigen.

**CORS:** `credentials: true` únicamente cuando `CORS_ORIGINS` lista orígenes explícitos
(`allowedHeaders`: `Content-Type`, `Authorization`, `X-Actor-Id`, `X-Portal-Csrf`). Un `*` en
`CORS_ORIGINS` se descarta con un log de error en producción (la API arranca) y hace fallar
el arranque fuera de producción. En producción web y API comparten origen (`/api`), sin CORS.

**Recuperar al usuario al recargar:** la web llama a `GET /me/permissions` con la cookie; no
existe `GET /auth/me`. Solo queda en `localStorage` la pista no sensible `authSessionHint`
(distingue «sesión caducada» de «nunca hubo sesión»). Al cargar la nueva versión se purgan
`authToken` y `authUser` heredados y cada persona inicia sesión una vez.

**`dev-header`:** sin cambios; la cookie se ignora por completo.

**Cabeceras de seguridad (BL-017):** Next envía CSP (con `'unsafe-inline'` en scripts y
estilos, y `'unsafe-eval'`/`ws:` solo en desarrollo), `X-Frame-Options: DENY`, `nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` mínima y HSTS
(`max-age=15552000`) solo si `X-Forwarded-Proto` es `https`; sin `x-powered-by`. La API
añade con un middleware propio `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
no-referrer`, CSP `default-src 'none'` (excepto `/docs`) y HSTS si `req.secure`; sin
`x-powered-by`; `set-cookie` y `cookie` se censuran en logs.

## Credenciales por correo (reset e invitación)

Rutas **públicas** (sin `CurrentUserGuard`) para gestionar la contraseña por correo
(`auth/auth-reset.controller.ts`). Usan tokens de un solo uso (`AuthToken`): el valor en
claro viaja solo en el correo y en BD se guarda únicamente su SHA-256
(`auth/auth-token.util.ts`, `auth/auth-token.service.ts`).

- `POST /auth/forgot-password` (`204`): solicita el reestablecimiento. Responde **igual
  exista o no el usuario** (no revela existencia, mismo criterio que el login). Si el
  usuario existe y está activo, emite un token `PASSWORD_RESET` y envía el correo con el
  enlace `APP_WEB_URL/restablecer-contrasena?token=...`. Admite 3 solicitudes por hora
  por identificador; las siguientes no emiten token ni correo, siguen respondiendo `204`
  y dejan un evento `PASSWORD_RESET_THROTTLED` (uno por ventana).
- `POST /auth/reset-password` (`200`): define una nueva contraseña consumiendo un token.
  Acepta tokens `PASSWORD_RESET` **y** `USER_INVITATION`, por lo que también completa la
  activación de cuenta invitada. En caso de éxito devuelve la **misma sesión que el login**
  (`LoginResponseDto`: `{ accessToken, expiresIn, user }`), reutilizando la emisión de JWT
  del login, de modo que el usuario queda autenticado y entra directo sin volver a iniciar
  sesión. Token inválido/purpose no permitido → `400`; token caducado o ya usado → `410`;
  contraseña que no cumple la política (mínimo o común) → `400`, sin consumir el token.
- `POST /users/{id}/invite` (`204`): protegido por `JEFE_AREA`. Emite un token
  `USER_INVITATION` y envía la invitación con el enlace `APP_WEB_URL/activar-cuenta?
  token=...`. El reenvío invalida el token previo no usado (queda un único enlace
  vigente).

El token se emite/consume dentro de una transacción junto con la auditoría
(`AuditEvent`, acción `UPDATE` sobre `USER`, sin incluir nunca el token) y la
actualización del `passwordHash`; el envío del correo ocurre **fuera** de la
transacción. Vigencias configurables por entorno: `PASSWORD_RESET_TTL`
(default `1h`) y `USER_INVITATION_TTL` (default `72h`). El mínimo de contraseña vive en la
maestra `AUTH_PARAM` (ver «Política de contraseñas»).

Crear usuarios (`POST /users`) es exclusivo de `JEFE_AREA`: la clase `UserController` admite a `ADMIN`, `JEFE_AREA` y `LIDER_PROCESO`, pero el método `create` declara `@Roles(JEFE_AREA)` y anula la lista de la clase (decisión D-01 de BL-102).

## Cambio de contraseña obligatorio

El jefe de área puede exigir que una o varias personas cambien su contraseña en su
próximo uso del portal (`POST /users/force-password-change`; en la web, «Equipo y
permisos»). El indicador es la columna `users.must_change_password` (default `false`;
ninguna migración ni el seed marcan a nadie: la activación es manual).

- **Bloqueo (solo modo `jwt`).** `load-actor.ts` lee el indicador en cada petición, así
  que surte efecto de inmediato sobre sesiones ya abiertas, por cookie o por Bearer
  (MCP, scripts), sin tocar el token. `CurrentUserGuard` responde `403`
  `{ code: "PASSWORD_CHANGE_REQUIRED", message: "Debes cambiar tu contraseña antes de
  continuar." }` en toda ruta autenticada salvo `GET /me/permissions` (devuelve
  `mustChangePassword: true`) y `POST /auth/change-password`. Las rutas públicas
  (`login`, `logout`, `forgot-password`, `reset-password`) siguen funcionando. El orden
  de errores es: sin identidad `401`; cookie sin CSRF en escritura `403` de CSRF (sin
  `code`); marcado `403` con `code`; después el rol. En `dev-header` el indicador se
  ignora.
- **Salida.** `POST /auth/change-password` (Bearer o cookie con `X-Portal-Csrf: 1`) exige
  la contraseña actual, aplica la política de contraseñas y que la nueva sea distinta, y
  limpia el indicador en la misma transacción. Reutiliza el límite de intentos del
  login (`429` con `Retry-After`). La contraseña actual incorrecta da `400` (no `401`,
  que la web interpreta como sesión caducada). La sesión y los JWT emitidos siguen
  valiendo tras el cambio (el `sub` no cambia); revocarlos queda en el backlog.
- **Restablecer por correo también limpia el indicador**, porque prueba la propiedad
  del buzón y fija una contraseña nueva; así quien olvidó la actual no queda atrapado.
  Si la persona estaba marcada, el reset rechaza con `400` una contraseña igual a la
  actual y el token no se consume.
- **El jefe no se bloquea a sí mismo:** `all: true` lo excluye siempre; solo queda
  marcado si se incluye de forma explícita en `userIds` (la web lo avisa). Siempre puede
  salir con `change-password` o `reset-password`, y `enabled: false` retira la
  exigencia.
- **Auditoría:** `PASSWORD_CHANGE_REQUIRED` y `PASSWORD_CHANGE_CLEARED` (actor = quien
  ejecuta, objeto = la persona) y `PASSWORD_CHANGED` (actor = la propia persona), con
  `before`/`after` solo del indicador. Nunca contraseñas, hashes ni longitudes.
- **Cuenta del MCP o de servicio.** No existe el concepto en el modelo y no se excluye
  sola. Si la persona cuya identidad usa el MCP queda marcada, toda tool responde «Tu
  usuario debe cambiar la contraseña antes de seguir…» hasta que la cambie en el portal.
  Para dejarla fuera, marca por `userIds` o usa `all` con `excludeUserIds`. Si usa
  `MCP_LOGIN_PASSWORD`, actualízala tras el cambio.

## Campos de credenciales: nunca salen por la API

Ninguna respuesta HTTP, ni la del MCP que la reenvía, contiene `passwordHash`, `tokenHash`, `password`, `resetToken`, `passwordCiphertext` ni `awsSecretAccessKeyCipher`. Tres capas, de la raíz a la red:

1. **Cliente Prisma** (`PrismaService`): `omit` global de `User.passwordHash` y `AuthToken.tokenHash`. Ninguna consulta los trae, tampoco las relaciones anidadas (`include: { user }`). Solo el login los pide con `omit: { passwordHash: false }`.
2. **Mapeador explícito** (`user-response.mapper.ts`): `/users` devuelve una lista blanca de campos.
3. **Interceptor global** (`SensitiveFieldsInterceptor`): elimina esas claves de cualquier respuesta JSON y registra un `WARN` con la ruta (sin el valor) si encontrara alguna. No toca `Date`, `Buffer` ni descargas.

Una prueba de Jest recorre `openapi.json` y falla si algún schema de respuesta declara esas propiedades; una prueba del MCP comprueba que ninguna tool las menciona.

## Tokens de acceso personales (Bearer de larga duración)

Cada persona crea desde `/perfil` tokens `cphpat_…` de 30 a 365 días para el MCP y los scripts.
- Solo Bearer: `JwtActorResolver` reconoce el prefijo `cphpat_` y resuelve al actor por el hash. Una cookie `portal_session` con ese prefijo se trata como sin identidad (`401`); ningún endpoint emite cookie a partir de un token.
- Se rechazan con `401` el token desconocido, revocado o vencido y el de un usuario inactivo (desactivar a la persona anula sus tokens al instante).
- El actor lleva `accessTokenId`. Con él, las rutas con `@DenyAccessToken()` responden `403`: los controladores de tokens (`/me/access-tokens`, `/admin/access-tokens`) y `POST /auth/change-password`.
- La administración (`/admin/access-tokens`) exige `@Roles(ADMIN)`; el menú usa el módulo `systemSettings`. `/perfil` solo exige sesión.

## El actor (`CurrentActor`)

Resuelto por petición y adjuntado a `request.actor`, se inyecta en los controllers con
`@CurrentActor()`. Contiene (`auth/current-actor.ts`):

- `userId`, `name`, `identifier`.
- `grants`: lista de grants activos, cada uno con `processId`/`processCode`/
  `processName` y `roleCode`/`roleName`.
- `roleCodes`: unión de roles sobre todos los grants activos.
- `scopedProcessIds`: procesos con grant activo (el **alcance**).
- `isJefeArea`: si tiene algún grant `JEFE_AREA`.
- `isLiderProceso`: si tiene algún grant `LIDER_PROCESO`. Abre la **visibilidad de
  lectura** de las solicitudes (ver «Visibilidad de solicitudes» abajo).

Si no hay identidad, o el usuario no existe o está inactivo, el *resolver* devuelve
`null` y el guard responde `401`. Un grant cuyo `role.code` no pertenezca al conjunto
cerrado se ignora (no se propaga un rol no tipado).

## Roles

Catálogo cerrado de 3 perfiles (`auth/role-code.ts`), cuyo `code` gobierna la
autorización:

- `JEFE_AREA`
- `LIDER_PROCESO`
- `INTEGRANTE`

La tabla `roles` espeja estos mismos códigos. No son administrables como las maestras
de negocio.

Además existe el rol de **sistema** `ADMIN`, GLOBAL e independiente del área: no se
concede por grant ni por proceso y no tiene fila en `roles`. Su único origen es la columna
booleana `User.isAdmin`; cuando es `true`, `load-actor.ts` añade `RoleCode.ADMIN` a
`roleCodes` sin ampliar `scopedProcessIds`, de modo que `@Roles(ADMIN)` funciona igual que
con los demás roles. `ADMIN` es ortogonal a `JEFE_AREA`: un admin sin grants no es jefe, y
un jefe sin `isAdmin` no ve la configuración del sistema. El actor expone `isAdmin:
boolean`. Se siembra un administrador inicial (`admin@demo.local`); los demás se gestionan
con `PATCH /admin/users/:id/admin-flag` (no se puede degradar al último admin activo).

### Miembro, líder de proceso y jefe de área

La jerarquía **no es un campo «responde a»**: se deduce de la pertenencia a un proceso
y del rol del grant. Un jefe de área está por encima de todos los procesos; un líder
dirige los procesos donde tiene grant `LIDER_PROCESO`; un miembro (`INTEGRANTE`) trabaja
en los procesos donde tiene grant. Un jefe puede tener varios líderes y un líder varios
miembros, sin guardar la relación entre personas. El jefe no necesita un proceso propio:
su autoridad viene de tener **cualquier** grant `JEFE_AREA` activo (`load-actor.ts`,
`isJefeArea`); como `Grant.processId` es obligatorio, conserva al menos un grant sobre un
proceso real. Un usuario puede tener **varios grants** (distintos procesos y roles) y se
evalúa la unión.

**Procesos autorizados de un activo** = proceso propietario (`Asset.processId`, el
responsable principal) ∪ procesos de visibilidad (`AssetProcessVisibility`). Un activo es
transversal: varios procesos lo usan y todos los autorizados tienen el mismo trato
(`KnowledgeScopeService.authorizedProcessIds`).

Capacidades sobre activos y documentos:

| Capacidad | Miembro (proceso autorizado) | Líder (proceso autorizado) | Jefe de área |
| --- | --- | --- | --- |
| Ver el activo y sus documentos | Sí | Sí | Sí (todos) |
| Crear, editar y versionar documentos | Solo en `BORRADOR` | Sí, en cualquier estado del activo (también `ACTIVO`) | Sí |
| Cambiar el estado de un documento | No | Enviar a aprobación, archivar, devolver a borrador | Sí |
| Publicar directo (→ `VIGENTE`) o aprobar/rechazar | No | No | **Solo el jefe** |
| Crear, editar y cambiar el estado del activo; fijar procesos visibles | No | No | **Solo el jefe** |

Sin grant en ningún proceso autorizado el activo queda fuera del alcance: la lectura
responde `404` y, si se llama directo al servicio de alcance, la escritura responde `403`.
Un activo sin visibilidades se comporta como antes (solo el propietario).

**FMAA ya no existe como proceso.** La «coordinación multiproceso» no era un proceso
más, era el jefe de área. La migración `20261222090000_retirar_fmaa` lo dejó inactivo
(`active=false`, sin borrar las filas históricas), reasignó los activos que tenía como
propietario a un proceso real y desactivó sus grants solo cuando la persona conserva
otro grant activo con el mismo rol. El seed ya no lo crea. El valor de enum
`ProcessKind.COORDINATION` se conserva en el contrato pero está **obsoleto**. Detalle y
rollback en `modelo-datos.md` (Retiro de FMAA) y en BL-098.

**Punto pendiente (decisión de no cambiar ahora):** el líder ve hoy **todas** las
solicitudes, no solo las de sus procesos (`isLiderProceso` en
`request-scope.service.ts`, línea 23). Se deja así por decisión; acotarlo al alcance de
sus procesos queda como cambio futuro.

## Grants y alcance

Un **grant** asigna a un usuario un rol dentro de un proceso (`Grant`: `userId` ×
`roleId` × `processId`, único). Es el corazón del alcance:

- Al endpoint de grants acceden `ADMIN`, `JEFE_AREA` y `LIDER_PROCESO`
  (`grant.controller.ts`); la jerarquía y el alcance los decide el service.
- **Jerarquía de asignación** (`auth/role-hierarchy.ts`): cada rol tiene un rango
  (`ADMIN=4`, `JEFE_AREA=3`, `LIDER_PROCESO=2`, `INTEGRANTE=1`). Un actor solo concede o
  revoca un grant cuyo rol esté **estrictamente por debajo** de su rango máximo
  (`canAssignRole`). Conceder/revocar un rol igual o superior → `403`. Por eso un
  `roleCode ADMIN` responde `403` (la jerarquía se evalúa **antes** de resolver el rol,
  no `500`).
- **Alcance por proceso**: un actor no-admin solo concede/revoca grants en procesos
  dentro de su `scopedProcessIds`; fuera de alcance → `403`. `ADMIN` está exento
  (alcance global).
- Conceder un grant ya activo → `409`; conceder uno revocado lo reactiva.
- Revocar es *soft* (`active=false`), para conservar trazabilidad.
- Cada alta/baja queda en auditoría (`AuditEvent` con acción `CREATE`/`REVOKE`).

En la **lectura** de grants (`findMany`): `ADMIN` ve todos (`{}`); el resto solo las
filas cuyo proceso esté en `scopedProcessIds`.

## Guards: cómo se protege cada endpoint

Dos guards, en este orden (`auth/current-user.guard.ts`, `auth/roles.guard.ts`):

1. **`CurrentUserGuard`** resuelve el actor y lo adjunta; sin actor válido → `401`. Se
   aplica por módulo, nunca como guard global.
2. **`RolesGuard` + `@Roles(...)`**: exige que el actor tenga al menos uno de los roles
   declarados; si no → `403`. Si no hay `@Roles`, deja pasar (el control fino queda al
   service).

El `@Roles` puede estar a nivel de controller (todo el controller) o por endpoint; el
`RolesGuard` usa `getAllAndOverride`, de modo que el `@Roles` del método **sobreescribe**
al de la clase. Por ejemplo, en `tasks` el ver/estado lo tienen los 3 roles, pero
crear/editar/borrar exige `JEFE_AREA`/`LIDER_PROCESO`. En `approval`, la clase permite
`JEFE_AREA`/`LIDER_PROCESO` (ver cola e histórico), pero `POST /requests/:id/approval`
declara `@Roles(JEFE_AREA)`: la **decisión** de aprobar o devolver es exclusiva del jefe
de área y un líder recibe `403`. Lo mismo vale para `POST /requests/batch-approval` (aprobar solicitudes en lote, oleada 4 PR E): `@Roles(JEFE_AREA)` por handler, el líder recibe `403`. Que el jefe apruebe una solicitud que él mismo creó está permitido (la separación de funciones no cambia) y queda marcado con `approvedByCreator` en la auditoría.
También es exclusiva del jefe de área la gestión de los procesos que intervienen en el plan (GET/PUT /requests/:requestId/plan/participants, @Roles(JEFE_AREA) por handler sobre un controller que admite jefe y líder): el líder, el integrante y ADMIN (ortogonal a JEFE_AREA) reciben 403.

En `assets` la lectura (`GET`) la tienen los 3 roles de área (`JEFE_AREA`,
`LIDER_PROCESO`, `INTEGRANTE`); `ADMIN` no figura en el `@Roles` del controller y por
tanto no accede al módulo de activos. La **escritura** (crear/editar/cambiar estado)
está reservada al jefe de área: los handlers `POST/PATCH/POST :id/status` llevan
`@Roles(JEFE_AREA)` y el service lo reafirma con `requireAssetGovernor` (403 para
líder/integrante/admin). El activo es genérico y compartido; el jefe define qué procesos
pueden verlo/usarlo (tabla puente `AssetProcessVisibility`), y el líder solo **asocia**
activos visibles a sus solicitudes y gestiona los documentos vinculados
(`requireAssetWritable`/`requireProcessManager`, sin cambios). Oleada 2: **publicar
directo** un documento (`POST /documents/:id/status` hacia `VIGENTE` desde `BORRADOR` o
`ARCHIVADA`) es solo del jefe de área (`403` para el líder, que envía a aprobación), y
solo un activo `ACTIVO` admite asociaciones nuevas a solicitudes (`409` si está en
borrador o retirado; la asociación ya hecha se conserva).

**Cierre de tareas (BL-036 E3, cambio de reglas).** En `PATCH /tasks/:id/status` el
permiso sobre el estado depende además de la transición: **terminar** una tarea
(`EN_REVISION → TERMINADA`, es decir, aprobarla) y **reabrirla** (`TERMINADA → EN_CURSO`)
solo pueden hacerlo `JEFE_AREA` y `LIDER_PROCESO`; un integrante, aunque sea el
responsable, recibe `403` con un mensaje en español (debe enviarla a revisión y esperar
la aprobación). Enviar a revisión y devolver siguen siendo del responsable, el líder y el
jefe, y enviar a revisión exige avance 100 % y la evidencia que pida la tarea (`409`). La
cola de aprobación `GET /tasks/pending-review` y la aprobación en lote
`POST /tasks/batch-approve` son exclusivas de `JEFE_AREA` y `LIDER_PROCESO` (el integrante
recibe `403`); en el lote, las tareas cuyo responsable es el propio actor se omiten con motivo. La interfaz solo refleja este permiso con los `roleCodes` del actor; el
servidor es quien decide.

## Matriz de módulos (`auth/module-matrix.ts`)

`MODULE_MATRIX` mapea cada clave de módulo a los roles permitidos. Es la **única fuente
de verdad** compartida con el frontend: el menú usa las mismas claves para filtrarse.

| Módulo | Integrante | Líder | Jefe |
| --- | :---: | :---: | :---: |
| `demandOverview` | — | ✓ | ✓ |
| `dashboard` | ✓ | ✓ | ✓ |
| `requests` | ✓ | ✓ | ✓ |
| `triage` | — | ✓ | ✓ |
| `priority` | — | ✓ | ✓ |
| `plan` | — | ✓ | ✓ |
| `portfolio` | ✓ | ✓ | ✓ |
| `project` | ✓ | ✓ | ✓ |
| `assigned` | ✓ | ✓ | ✓ |
| `task` | ✓ | ✓ | ✓ |
| `log` | ✓ | ✓ | ✓ |
| `meeting` | ✓ | ✓ | ✓ |
| `asset` | ✓ | ✓ | ✓ |
| `docs` | ✓ | ✓ | ✓ |
| `capacity` | ✓ | ✓ | ✓ |
| `admin` | — | — | ✓ |
| `frameworks` | ✓ | ✓ | ✓ |
| `review` | — | ✓ | ✓ |
| `audit` | ✓ (alcance propio) | ✓ | ✓ |
| `team` | — | — | ✓ |
| `permissions` | ✓ | ✓ | ✓ |
| `chat` (BL-091; también `ADMIN`) | ✓ | ✓ | ✓ |
| `systemSettings` | — | — | — |
| `areas` | — | — | ✓ |
| `processesAdmin` | — | — | ✓ |
| `requesters` | — | — | ✓ |
| `aiSettings` | — | — | — |
| `recurring` | ✓ | ✓ | ✓ (también `ADMIN`) |
| `closureRequirements` (BL-099) | ✓ (solo lectura) | ✓ (solo lectura) | ✓ (lee y define) |

> `systemSettings` (configuración del sistema: SMTP y administradores), `areas`
> (gestión de áreas organizativas) y `aiSettings` (configuración de los agentes de
> IA) son exclusivos del rol de **sistema** `ADMIN`: ningún rol de área los ve.
> `areas` (gestión de áreas organizativas), `processesAdmin` (administración de procesos) y `requesters` (maestro de solicitantes) los ven `ADMIN` y `JEFE_AREA`.
> `MODULE_MATRIX` tiene por tanto 26 claves; un `JEFE_AREA` ve todas menos
> `systemSettings` y `aiSettings`.
>
> `recurring` (actividades recurrentes) lo ven los tres roles de area para la
> operacion (ver "que me toca" y completar ocurrencias); la gestion de definiciones Desde la oleada 3 (D14) `ADMIN` también tiene `recurring`: ve la sección en el menú y abre directo en «Gestión»; no tiene «Qué me toca» porque no es responsable de ocurrencias (`GET /recurring-activities/occurrences/my-work` le devuelve una lista vacía: el alcance «mía» no usa el alcance total del administrador). Un administrador que además tenga rol de área conserva «Qué me toca».
> la acota el service a `JEFE_AREA`/`ADMIN`.

`GET /me/permissions` también devuelve `roleCodes` (los códigos de rol efectivos del
actor, incluido `ADMIN` si aplica); el frontend los usa para ofrecer en «Equipo y
permisos» únicamente los roles que el actor puede asignar según la jerarquía, pero el
backend sigue siendo la autoridad (`POST /grants` responde `403` ante un rol igual o
superior).

`allowedModulesFor(roles)` deriva la unión de módulos visibles para el actor; un módulo
se muestra si alguno de sus roles lo permite. `GET /me/permissions` devuelve rol,
alcance y módulos permitidos; el frontend usa `allowedModules` para esconder ítems del
menú, pero el servidor sigue validando cada operación.

**Capacidades (`capabilities`).** `GET /me/permissions` añade un arreglo con todas las acciones
de negocio del catálogo `CAPABILITY_CATALOG` (`apps/api/src/modules/auth/capability-matrix.ts`),
en orden fijo, cada una con `allowed` (alguno de los roles del actor la permite) y
`allowedRoles` (quién sí puede, para saber a quién pedirla). `capabilitiesFor(roles)` es una
función pura y la web no repite reglas por rol. El catálogo reutiliza `MODULE_MATRIX` cuando hay un
módulo equivalente y declara `enforcedBy` (controlador y handler); la prueba
`capability-matrix.spec.ts` lee el `@Roles` real de esos handlers y falla si la lista de roles de
la matriz no coincide, así un cambio de `@Roles` sin actualizar la matriz rompe CI.
El administrador solo tiene `admin.structure` y `system.settings`: no participa en
solicitudes ni en planes.

`capacity.schedule.manage` (grupo «Ejecución», alcance `PROCESS`, BL-087): jefe de área y
líder de proceso definen el horario de trabajo de las personas de su alcance
(`PUT /capacity/schedules/:userId`; el líder recibe `404` fuera de su alcance). La plantilla
por defecto (`:userId = default`) y los festivos y medios días (`POST`, `PATCH` y `DELETE
/capacity/exceptions`) son solo del jefe de área (`403` a los demás). Las lecturas de la
capacidad semanal son de los tres roles con su alcance; `GET /capacity/data-gaps`, de jefe y
líder.

Uso directo de la matriz en la API: `POST /catalog-items` y `PATCH /catalog-items/:id`
declaran `@Roles(...MODULE_MATRIX.admin)`, de modo que la escritura de Maestras sigue a
la fila `admin` (hoy solo `JEFE_AREA`; integrante, líder y administrador reciben `403`).
La lectura (`GET`) queda abierta a cualquier actor porque los formularios usan las
maestras. La web lo refleja: sin el módulo `admin`, `/catalogs` se muestra en solo
lectura.

## Documentos requeridos para el cierre (BL-099)
Qué documentos exige el cierre es una decisión del jefe de área; el resto del equipo los ve y los carga.
| Qué | Quién |
| --- | --- |
| Ver la configuración (`GET /closure/requirements`) y descargar la guía | `JEFE_AREA`, `LIDER_PROCESO` e `INTEGRANTE`. |
| Crear, editar, ordenar, activar o desactivar, excluir un base en un proceso y adjuntar o quitar la guía | **Solo `JEFE_AREA`** (capacidad `closure.requirements.manage`). Líder, integrante y `ADMIN` reciben `403`; el servicio lo comprueba además del `@Roles`. |
| Ver el checklist de un proyecto | El alcance de lectura de solicitudes (`RequestScopeService`) en `GET /requests/:id/closure/requirements`; el estado del cierre (`GET /requests/:id/closure`) conserva su alcance propio. |
| Cargar, enviar a aprobación y aprobar los documentos | Sin reglas nuevas: los permisos de Documentos (PR #148). El líder de cualquier proceso autorizado del activo (dueño o visibilidad) carga y envía; el integrante autorizado solo en borrador; solo el jefe aprueba. |
| Editar el correo de un solicitante | Sin cambios: `JEFE_AREA` y `ADMIN` (`/requesters`). |
La capacidad aparece en `/me/permissions` con grupo «Conocimiento» y alcance `AREA`.
## Chat de GIBO: visibilidad y permisos (BL-091)

El módulo de navegación `chat` (`MODULE_MATRIX.chat`) está abierto a los tres roles de área **y a `ADMIN`**, porque también conversa. La API (`/chat/*`) no declara `@Roles`: toda decisión de acceso se toma por membresía en `ChatAccessService`, nunca por rol.

| Qué | Quién |
| --- | --- |
| Escribir a cualquier usuario activo (directo) | Cualquier rol (decisión D1). |
| Crear grupos y canales privados | Cualquier rol (decisión D2). |
| Crear un canal público | Capacidad `chat.channel.public.create`: `JEFE_AREA` y `LIDER_PROCESO`. El servicio la evalúa con la misma lista de roles del `CAPABILITY_CATALOG` (no hay `@Roles` que la respalde porque el endpoint es común). |
| Explorar y leer un canal público; unirse | Cualquier usuario activo. |
| Leer una conversación privada, un grupo o un directo | Solo sus miembros vigentes. **Ni `JEFE_AREA` ni `ADMIN`** (decisión D4); una conversación ajena responde `404`. |
| Publicar en un canal de solo anuncios | El dueño, `JEFE_AREA` y `LIDER_PROCESO`; el resto lee. |
| `@canal` en conversaciones de más de `MENCION_CANAL_MAX` personas | El dueño, `JEFE_AREA` y `LIDER_PROCESO`. |
| Archivar un canal no automático | El dueño o `JEFE_AREA` (este puede archivar un canal público sin ser miembro). |
| Editar o eliminar un mensaje | Solo su autor (edición dentro de `EDICION_MINUTOS`; eliminar siempre). |
| Canales de proceso | Los gobierna el sistema con los grants activos: nadie los renombra, archiva ni les añade o quita gente a mano. |

`GET /chat/stream` se autentica como el resto (cookie `portal_session` o Bearer). Un token de acceso personal también sirve: el MCP no expone el chat, pero el Bearer no se rechaza. Una persona desactivada sale de todas sus conversaciones y su flujo SSE deja de valer al reconectar. La capacidad nueva aparece en `/me/permissions` con grupo «Comunicación» y alcance `AREA`.

## Bitácora del proyecto: visibilidad y permisos (BL-095)
La API de la bitácora (`/requests/{id}/timeline`, `/tasks/{id}/timeline`, `/requests/{id}/notes`, `/tasks/{id}/notes`, `/project-notes/*`, `/requests/{id}/restrictions` y `/tasks/{id}/restrictions`) no declara `@Roles`: la decisión de acceso es el alcance de lectura de solicitudes (`RequestScopeService`), el mismo del resto del portal. `ADMIN` no lo amplía.
| Qué | Quién |
| --- | --- |
| Leer la línea de tiempo, las notas, las versiones y las restricciones | Quien puede ver la solicitud (jefe y líder: todas las no eliminadas; integrante: las de sus procesos y las que creó). Fuera de alcance, `404`. |
| Escribir una nota o una respuesta | Igual, si la solicitud no está `CERRADA`, `RETIRADA` ni eliminada (`409` si lo está). El integrante también escribe. |
| Mencionar a una persona | Solo cuentan las personas activas que pueden ver la solicitud; las demás se ignoran. |
| Editar una nota | Solo su autor, dentro de `EDICION_MINUTOS` (nadie más, tampoco el jefe). |
| Eliminar una nota (borrado lógico) | Su autor sin límite de tiempo o `JEFE_AREA`; queda en auditoría. Nadie borra de forma definitiva. |
| Abrir o cerrar un periodo de restricción | Automático, con los permisos de `PATCH /tasks/{id}/status` y de `POST /requests/{id}/block` y `unblock`. |
| Notas que citan un proyecto | Una nota de otro proyecto que cita este solo aparece a quien puede ver también ese proyecto de origen. |
Un token de acceso personal puede leer la bitácora (el MCP expone solo la lectura); la escritura es de personas desde la web. El aviso en tiempo real (SSE) lleva solo ids y llega únicamente a quien puede ver la solicitud.
## Resumen de cómo se decide el acceso

1. El guard resuelve el actor (header según `AUTH_MODE`) → `401` si no es válido.
2. `@Roles` + `RolesGuard` filtran por rol → `403` si falta el rol.
3. El service aplica el alcance por proceso → `404` para filas fuera de alcance.
4. El service aplica reglas finas por rol/estado → `400`/`409` cuando la operación no
   procede (p. ej. el integrante solo opera su propia tarea; registrar una validación
   no aprueba un gate; el integrante solo registra las ejecutadas por él mismo, mientras
   que el jefe y el líder del proceso principal pueden registrarlas a nombre de otra
   persona; una solicitud cerrada no admite cambios en sus controles).

## Visibilidad de solicitudes

El alcance de **lectura** de las solicitudes tiene **una sola definición**:
`requestScopeWhere` / `RequestScopeService` (`apps/api/src/modules/request/request-scope.service.ts`,
exportado por `RequestModule`). La usan Solicitudes, Triage, Priorización, Aprobaciones
(cola `pending-approval`), Planificación, **Portafolio** (`GET /portfolio`) y el **Panel del
área** (`/area-control/*`, incluidos sus conteos de tareas), de modo que las cifras de todas
las pantallas coinciden para el mismo usuario. Los filtros de cada pantalla (proceso,
estado, banda) solo **intersectan** este alcance: nunca lo amplían.
- `ADMIN` conserva su comportamiento: no amplía este alcance (sin grants solo ve lo que
  creó).
- Excepciones deliberadas (flujos de escritura de jefatura): cierre de proyectos
  (`closure`) y controles de gobierno (`governance`) siguen limitados al jefe de área o a
  los procesos con grant.

> **Cambio de visibilidad.** Antes el Portafolio y el Panel restringían al líder y al
> integrante a `mainProcessId ∈ scopedProcessIds`. Ahora **amplían** lo que ven: el
> **líder** ve en Portafolio y Panel todas las solicitudes (también las de otros procesos y
> las sin proceso, como ya ocurría en Solicitudes) y el **integrante** ve también las que
> creó aunque no tengan proceso. Los conteos del Panel (p. ej. «Solicitudes en alcance»,
> «pendientes de triage») pasan a coincidir con los de Solicitudes y Triage.

Regla:

- `JEFE_AREA` **o** `LIDER_PROCESO`: ven **todas** las solicitudes (sin filtro por
  `mainProcessId`), incluidas las que **aún no tienen proceso principal** (recién
  registradas, antes del triage). Así cualquiera de ellos puede tomarlas y triarlas.
- `INTEGRANTE` puro (sin ninguno de esos roles): las de sus `scopedProcessIds`
  **y siempre las que él mismo registró** (`createdByUserId = su usuario`). El
  `scopeWhere` aplica un `OR` entre `mainProcessId in scopedProcessIds` y
  `createdByUserId`, de modo que el creador ve su solicitud aunque **aún no tenga
  proceso principal** (`mainProcessId = null`, antes del triage). Una solicitud
  sin proceso creada por **otro** sigue sin ser visible para él. Al fijarse el
  proceso en el triage, el alcance pasa a comportarse como el del resto de
  solicitudes.

La apertura al líder es **solo de lectura/visibilidad**. Las escrituras siguen protegidas
por los gates de cada etapa (`requireInScope`, que reutiliza el mismo `scopeWhere`): por
diseño eso habilita al líder a hacer triage y avanzar el flujo sobre cualquier solicitud
que ahora ve, pero las decisiones con `@Roles` más estrictos (p. ej. aprobar, exclusivo de
`JEFE_AREA`) no cambian. `GET /my-work` («mis tareas») no se amplía: sigue mostrando solo
las tareas del propio usuario.

**Editar y reenviar una solicitud (oleada 2, D3 y D4).** La visibilidad no da permiso de
edición. `PATCH /requests/:id` y `POST /requests/:id/resubmit` no llevan `@Roles`: la
política se resuelve en `RequestService` (`request-edit-policy.ts`) según el estado.

| Estado | Editan la ficha | Reenvían a triage |
| --- | --- | --- |
| `REGISTRADA` | Quien la registró, líder del proceso principal o jefe | — |
| `DEVUELTA` | Quien la registró, líder del proceso principal o jefe | Los mismos |
| `EN_TRIAGE`, `BACKLOG_PRIORIZADO`, `RECHAZADA`, `RETIRADA` | Líder del proceso principal o jefe | — |
| `COMPROMETIDA` a `OPERATIVA` | Líder del proceso principal o jefe, con justificación obligatoria | — |
| `CERRADA` | Nadie (`409`) | — |

«Líder» es quien tiene grant `LIDER_PROCESO` en el proceso principal de la solicitud; si aún
no tiene proceso, cualquier líder. Los demás reciben `403` con el motivo en español.
**Cambio para el equipo:** antes cualquier persona con la solicitud en su alcance podía
editar su ficha en cualquier estado salvo `CERRADA`; ahora el integrante solo edita las que
registró mientras están Registradas o Devueltas. El solicitante ve la decisión del triage y
su motivo en la propia solicitud (`currentTriageReason`), sin acceso a
`GET /requests/:id/triage` (sigue restringido a jefe, líder y `ADMIN`).

Las lecturas por ID visible (`GET /codes/:code`, `GET /requests/by-code/:code`, `GET /plan-phases/by-code/:code`, junto con `GET /tasks/by-code/:code`) usan esa misma definición (`requestScopeWhere`) y los roles `JEFE_AREA`, `LIDER_PROCESO` e `INTEGRANTE`: un código inexistente o fuera de alcance responde `404` con el mismo mensaje, sin revelar que existe.

La búsqueda por texto (`GET /search`, oleada 4) usa los mismos roles y el mismo alcance: el texto solo intersecta `requestScopeWhere`, así que el integrante encuentra únicamente solicitudes de sus procesos o creadas por él (y las tareas de esas solicitudes). El `ADMIN` recibe `403`; en la web su paleta solo lista pantallas.

## Bitácora y reporte semanal: escritura y revisión

- **Escribir** (crear, editar, enviar, retirar el envío, eliminar) un diario o un semanal es solo del **autor**; el jefe de área y el líder ya no editan registros ajenos.
- **Proceso del alta** (BL-068): al crear un diario, un semanal, una reunión o un compromiso, el `processId` debe ser uno de los procesos del actor (`403` si no pertenece a él). El jefe de área puede usar cualquier proceso, pero uno inexistente da `400`.
- **Leer**: el integrante ve lo suyo, el líder lo de sus procesos y el jefe todo.
- **Qué puede imputar cada rol en una actividad planificada** (lo valida la API, no solo la interfaz): el **integrante** solo tareas donde es responsable y sus proyectos activos; el **líder** sus tareas y, en los procesos que lidera, las de los planes de esos procesos; el **jefe de área** sus tareas y las de todo su alcance (la interfaz propone «Mis proyectos» y permite «Todos del área»). En todos los roles el proyecto debe estar activo (o cerrado dentro de la ventana de gracia) y pertenecer al proceso del diario. Detalle en `modulos-backend.md`.
- **Revisar o devolver** (`/review`, `/return`): jefe de área o líder del proceso del registro, nunca el propio autor (403); solo desde `ENVIADO`. `REVISADO` es terminal. Devolver exige un motivo de 10 a 1000 caracteres y avisa al autor.
- **Sugerencias del día** (`/worklog/daily/:id/suggestions*`): solo el **autor** del diario las consulta y gestiona (403 «Solo el autor del diario puede gestionar sus sugerencias.» a cualquier otro rol, incluido el jefe); aceptar, descartar y restaurar solo en `BORRADOR` (409). Las tareas sugeridas respetan la misma regla de imputación por rol.

## Reuniones y compromisos: seguimiento

PR-4: las búsquedas `q` de `GET /meetings` y `GET /commitments` se aplican sobre el alcance único (`meetingWhere` y `commitmentWhere`; los filtros solo intersectan) y solo comparan con el código y el título de las solicitudes que el actor puede leer. `GET /coordination/requests` está abierto a los tres roles del módulo y lista las solicitudes con la visibilidad con que se valida al guardar el vínculo (`requestVisibilityWhere`). El motivo del bloqueo (`blockedReason`) lo envía quien puede transicionar el compromiso, sin permiso nuevo.

- **Duración de un acta cerrada**: el PATCH que solo completa `durationMinutes` lo pueden hacer el responsable de la reunión, el líder del proceso o el jefe de área (403 a otros). Cualquier otro cambio sobre un acta cerrada sigue en 409.
- **Enviar el acta por correo** (`GET /meetings/:id/minutes-mail` y `POST /meetings/:id/send-minutes`): solo el responsable de la reunión, el líder del proceso o el jefe de área (`canEditMinutes`; `403` a los demás participantes), dentro del alcance de reuniones (`404` fuera) y con el acta cerrada (`409`). Los destinatarios de GIBO solo pueden ser participantes, el responsable o quien envía; los correos externos no se guardan. Por el MCP lo expone `meeting.send-minutes` (escritura); el asistente del portal no lo tiene en su lista de acciones.
- **Descargar el acta en PDF** (`GET /meetings/:id/minutes.pdf`): cualquiera que pueda leer el acta (mismo alcance de reuniones que `GET /meetings/:id`; `404` fuera de él), abierta o cerrada. No se expone en el MCP (descarga binaria, exclusión permanente).
- **Compromisos abiertos de mis reuniones** (`GET /meetings/commitments-open`): cada persona ve solo los compromisos de las reuniones donde es **responsable**; no amplía la visibilidad de nadie (el seguimiento general sigue en `GET /commitments`, con su alcance por rol).
- **Compromisos de Mi trabajo** (`GET /commitments/my-work`): los del propio actor (asignado, o responsable si no hay asignado), todos los abiertos con tope de 200 filas; la condición personal reemplaza al alcance de líder, de modo que un líder conserva los suyos de procesos que no lidera; completarlos usa la transición existente.

### Reuniones: lectura y edición del acta (PR-1)

`POST /meetings/ai/structure` y `GET /meetings/ai/availability` (ayuda de IA del acta) usan los mismos roles del módulo (jefe de área, líder de proceso e integrante). El actor debe pertenecer al proceso indicado (`403` si no; el jefe actúa sobre todos). El agente `ACTAS` y la IA global se encienden desde Administración (solo `ADMIN`). El MCP no expone ninguno de los dos.

Todos los participantes de una reunión (y quien tiene un compromiso asignado) la ven; el líder la ve también en procesos que no lidera si participa. Editan el acta abierta, la eliminan y agregan o quitan participantes solo el responsable, el líder del proceso y el jefe de área; el participante lee y completa sus propios compromisos. Quien crea o edita el acta puede invitar a personas activas de cualquier proceso; eso no amplía su alcance: el participante de otro proceso ve solo esa reunión y los compromisos asignados a él, y puede cumplirlos (también desde Mi trabajo).
