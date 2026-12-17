# Capacidad semanal: horario base contra horas planeadas (BL-087)

Estado: especificación funcional y técnica de la fase 1. La especificación visual de las vistas la entrega el agente `disenador` antes de implementar (regla `25-marca-gibo`).
Absorbe lo pendiente de BL-066 y el plan de mejora 3.2. No cambia los límites arquitectónicos: el cálculo vive en `apps/api`; la web solo presenta.

## 1. Problema

El módulo actual (`/activos/capacidad`) casi no se usa. Verificado en producción el 2026-12-17:

- Disponibilidad: solo noviembre, 4 personas, 160 h cada una, cargada una vez el 5 de noviembre. Diciembre vacío.
- Asignaciones manuales: ninguna en noviembre ni en diciembre.
- El semáforo (`SOBRECARGA`, `OK`) depende de esos dos datos manuales. El plan, que sí se mantiene, solo aparece como «planificado», informativo y por mes.
- El planificado mensual asigna toda la tarea al mes de su `startDate`, sin repartirla. Una tarea de tres semanas pesa solo en la primera.
- No hay horario: «disponible» es un número suelto.
- Los planes sí tienen datos: en tres planes revisados (37 tareas), todas traen responsable, fechas y horas estimadas.
- La demanda existe: el riesgo 8 del plan PRY-0042 dice «118 h planeadas frente a 117,6 h disponibles», calculado a mano fuera del módulo.

## 2. Objetivo

Que quien gestiona el equipo vea con anticipación quién va a quedar saturado, comparando el horario base de cada persona contra las horas que el plan le asigna cada semana, con el detalle de las tareas que explican la carga.

Indicador de adopción (se mide desde el primer día): semanas en que la matriz se abre antes de autorizar un plan, y alertas de datos faltantes corregidas.

## 3. Alcance de la fase 1

Incluye:

1. Horario base por persona, con vigencia y plantilla por defecto.
2. Excepciones de calendario globales (festivos y medios días). Las ausencias por persona quedan en la fase 2, pero la tabla ya las admite.
3. Planificado semanal repartido por día hábil.
4. Semáforo semanal con umbrales editables en Maestras.
5. Matriz persona por semanas, con detalle de tareas y días.
6. Alertas de datos faltantes del plan.
7. Vista «Mi semana» para cualquier persona.

No incluye: ausencias por persona (fase 2), impacto al autorizar un plan y capa de borradores (fase 3), notificaciones (fase 3), retiro de la disponibilidad y asignaciones mensuales (fase 4). Los endpoints y la pantalla mensuales siguen funcionando sin cambios.

## 4. Decisiones tomadas (supuestos a confirmar)

| # | Decisión | Supuesto adoptado |
|---|----------|-------------------|
| D1 | Las 42 h, ¿son 100 % planificables? | Parámetro `FACTOR_DEDICACION` (%), por defecto 100. Se ajusta en Maestras sin tocar código. |
| D2 | ¿Qué planes cuentan? | Solo `AUTORIZADO` en solicitudes vivas (misma regla D7 del cálculo mensual). Borradores, en fase 3. |
| D3 | ¿Estimación completa o restante? | Horas restantes: `estimateHours x (100 - avance) / 100`, con un decimal. |
| D4 | ¿Qué pasa con las asignaciones manuales? | Se conservan sin cambios en la fase 1; la decisión de reservas o retiro se toma en la fase 4 con datos de uso. |
| D5 | ¿Festivos y ausencias? | Cambio respecto de la propuesta inicial: los festivos y medios días globales entran en la fase 1. Sin ellos, la semana del 21 al 27 de diciembre de 2026 de un integrante con jornada de lunes a viernes no se vería sobrecargada (ver sección 9). Las ausencias por persona siguen en la fase 2. |
| D6 | ¿Quién edita el horario? | Jefe de área y líder de proceso, dentro de su alcance. La plantilla por defecto y las excepciones globales, solo el jefe de área. |

## 5. Modelo de datos (Prisma, solo en `apps/api`)

Migración nueva, solo aditiva.

### `work_schedules`

| Campo | Tipo | Nota |
|-------|------|------|
| `id` | uuid | |
| `userId` | uuid, nullable | `null` = plantilla por defecto para quien no tenga horario propio. |
| `effectiveFrom` | date | Vigencia desde esa fecha. Un cambio crea una versión nueva, no edita la anterior. |
| `createdAt`, `createdByUserId` | | Trazabilidad. |

Único por (`userId`, `effectiveFrom`). Para una fecha dada rige la versión con `effectiveFrom` más reciente que no la supere. Si la persona no tiene ninguna, rige la plantilla por defecto vigente.

### `work_schedule_days`

| Campo | Tipo | Nota |
|-------|------|------|
| `scheduleId` | uuid | FK con borrado en cascada. |
| `weekday` | int 1 a 7 | ISO, 1 = lunes. Si falta el día, no se trabaja. |
| `startMinute` | int 0 a 1439 | Minutos desde medianoche (7:30 = 450). |
| `endMinute` | int 1 a 1440 | Debe ser mayor que `startMinute`. |
| `breakMinutes` | int | Almuerzo; debe ser menor que la jornada bruta. |

Único por (`scheduleId`, `weekday`). Horas netas del día = (`endMinute` - `startMinute` - `breakMinutes`) / 60. El contrato externo usa «HH:mm».

### `capacity_exceptions`

| Campo | Tipo | Nota |
|-------|------|------|
| `id` | uuid | |
| `userId` | uuid, nullable | `null` = global (festivo o medio día). Con valor, ausencia de esa persona (fase 2). |
| `dateFrom`, `dateTo` | date | Rango inclusivo. |
| `workPercent` | int 0 a 100 | 0 = no se trabaja; 50 = medio día. |
| `reason` | text | Por ejemplo «Navidad». |

### Parámetros en Maestras (`CAPACITY_PARAM`, valor en la etiqueta, como `AUTH_PARAM`)

| Código | Defecto | Uso |
|--------|---------|-----|
| `FACTOR_DEDICACION` | 100 | Porcentaje de la jornada planificable. |
| `UMBRAL_HOLGURA` | 70 | Utilización menor o igual: `HOLGURA`. |
| `UMBRAL_LIMITE` | 90 | Utilización desde aquí hasta 100: `EN_LIMITE`. |
| `SEMANAS_VISTA` | 6 | Semanas que muestra la matriz. |

Entre `UMBRAL_HOLGURA` y `UMBRAL_LIMITE`: `NORMAL`. Por encima de 100: `SOBRECARGA`. El código lleva estos valores como respaldo si el parámetro falta. Un parámetro nuevo del seed no llega solo a producción: la migración lo inserta con `ON CONFLICT DO NOTHING`, y el PR lo declara.

Eventos de auditoría: alta de horario (`WORK_SCHEDULE`) y alta, edición o baja de excepción (`CAPACITY_EXCEPTION`). Hay que añadir ambos tipos al enum de `audit.service.ts` y al DTO de listado.

## 6. Cálculo (función pura, con pruebas unitarias)

Semana: lunes a domingo, en fechas UTC (las fechas de tareas llegan a medianoche UTC).

**Capacidad del día** de una persona = horas netas de su horario vigente ese día x (`workPercent` de la excepción aplicable / 100, 100 si no hay) x `FACTOR_DEDICACION` / 100. **Capacidad de la semana** = suma de sus días.

**Tareas que cuentan:** de planes `AUTORIZADO` en solicitudes no eliminadas ni en estado muerto (`DEAD_REQUEST_STATES`), con responsable, estado distinto de `TERMINADA` y horas restantes mayores que 0. Los hitos (0 h) no aportan.

**Reparto de una tarea** con inicio `s` y fin `e` (si falta `startDate`, `s = e`): las horas restantes se reparten entre los días de [`s`, `e`] con capacidad mayor que 0 en el horario del responsable, en proporción a la capacidad de cada día. Si el rango no tiene ningún día con capacidad, todas las horas van al primer día con capacidad desde `s`, y la tarea se marca `fueraDeHorario` en el detalle.

**Atrasado:** una tarea no terminada cuyo `endDate` es anterior al lunes de la semana actual se muestra como «atrasado» por persona (horas y cantidad). No se suma a ninguna semana, para no distorsionar el futuro.

**Utilización** = planificado / capacidad x 100. Si la capacidad es 0 y hay planificado, estado `SIN_CAPACIDAD`.

**Días sobre capacidad:** número de días de la semana donde el planificado del día supera su capacidad. Se informa aparte porque un total semanal puede ocultar la concentración (sección 9).

**Datos faltantes** (tareas de planes autorizados vivos, no terminadas): sin responsable, sin ninguna fecha, o sin horas estimadas (si no es hito).

## 7. API

Todos los endpoints llevan `@ApiOperation` con resumen en español, DTO con `@ApiProperty` y el alcance de `CapacityScopeService` (el mismo del módulo actual). Los filtros solo intersectan el alcance. Códigos visibles (`IdChip`) en toda fila que nombre solicitud o tarea.

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `/capacity/schedules` | Horario vigente de cada persona en alcance y la plantilla por defecto, con el total semanal. | Jefe, líder, integrante (solo el propio) |
| PUT | `/capacity/schedules/{userId}` | Crea una versión con `effectiveFrom` y los días. `userId` = `default` para la plantilla. | Jefe y líder en su alcance; plantilla: jefe |
| GET | `/capacity/exceptions` | Excepciones del rango pedido. | Los tres roles |
| POST, PATCH, DELETE | `/capacity/exceptions[/{id}]` | Gestión de excepciones globales. | Jefe |
| GET | `/capacity/weekly?weekStart=&weeks=&userId=` | Matriz: por persona y semana, capacidad, planificado, utilización, estado, días sobre capacidad, más el atrasado por persona. | Los tres roles, con su alcance |
| GET | `/capacity/weekly/detail?userId=&weekStart=` | Días (capacidad y planificado) y tareas de esa semana, con `horasEnSemana`. | Idem |
| GET | `/capacity/data-gaps` | Tareas con datos faltantes y su motivo. | Jefe y líder |

Reglas de validación: `endMinute` mayor que `startMinute`; `breakMinutes` menor que la jornada bruta; sin dos días con el mismo `weekday`.

## 8. MCP y documentación (mismo PR)

- Tools de solo lectura para schedules, exceptions, weekly, weekly detail y data-gaps, en `apps/mcp/src/tools/specs/`, con `access: 'read'`.
- La escritura (PUT de horario y excepciones) se excluye en `apps/mcp/src/tools/exclusions.ts`, con el motivo: «se gestiona desde la web en esta fase». Se revisa cuando exista el flujo de propuestas confirmadas del asistente.
- `npm run contracts:generate` y versionar `openapi.json`, `schema.d.ts` y la copia del api-client.
- Documentación: `modulos-backend.md` (sección `capacity`), `modelo-datos.md`, `frontend-pantallas.md`, entrada en `changelog.json` y `apps/mcp/README.md` si cambia el catálogo.
- Capacidades (`/me/permissions`): añadir `capacity.schedule.manage` al `CAPABILITY_CATALOG` y a `capability-matrix.ts`; la prueba `capability-matrix.spec.ts` exige que coincida con el `@Roles` real.
- No se tocan las rutas mensuales existentes.

## 9. Caso de aceptación (producción, semana del 21 de diciembre de 2026)

Persona con el horario del ejemplo: lunes a jueves de 7:30 a 17:00 con 1 h de almuerzo (8,5 h) y viernes de 7:30 a 16:30 (8 h): 42 h por semana. Tareas de PRY-0008 (12 tareas, 50 h en total), repartidas por día:

| Día | Planificado | Capacidad sin festivos | Capacidad con 24 medio día y 25 festivo |
|-----|-------------|------------------------|-----------------------------------------|
| Lun 21 | 5 h | 8,5 | 8,5 |
| Mar 22 | 7 h | 8,5 | 8,5 |
| Mié 23 | 12,5 h | 8,5 | 8,5 |
| Jue 24 | 10,5 h | 8,5 | 4,25 |
| Vie 25 | 0 h | 8 | 0 |
| Total | 35 h | 42 h = 83 %, `NORMAL` | 29,75 h = 118 %, `SOBRECARGA` |

La prueba debe comprobar, con el horario y las excepciones dadas, el reparto por día, 2 `diasSobreCapacidad` en ambos casos (miércoles 23 y jueves 24) y el estado de cada caso. Sin festivos el total semanal no alarma, y por eso el contador de días sobre capacidad entra desde la fase 1.

Otros criterios:

- [ ] Tarea terminada, de plan no autorizado o de solicitud muerta: no suma.
- [ ] Tarea de varios días que cruza dos semanas: sus horas se dividen entre ambas, sin doble conteo.
- [ ] Cambio de horario con `effectiveFrom` a mitad de semana: cada día usa su versión.
- [ ] Persona sin horario propio: usa la plantilla por defecto y la fila lo indica.
- [ ] Tarea con avance 50 %: cuenta la mitad de las horas.
- [ ] El detalle de una celda suma exactamente el planificado de esa celda.
- [ ] Un integrante solo ve su propia fila en `weekly` y `weekly/detail`; jefe y líder ven su alcance.
- [ ] Las alertas de datos faltantes listan cada tarea con su código (`PRY-0042-T07`) y el motivo.
- [ ] Los usuarios de prueba no aparecen en la matriz (ver 11).
- [ ] La vista mensual actual sigue igual.

## 10. Pantalla (resumen para el agente `disenador`)

Ruta nueva dentro del grupo Ejecución, junto a Capacidad. Vista semanal; el diseñador define la jerarquía visual, el color de los estados y la versión móvil.

- Matriz: una fila por persona, una columna por semana (las de `SEMANAS_VISTA`). Cada celda muestra utilización, horas y el contador de días sobre capacidad. Color por estado; nunca solo color (texto o icono).
- Clic en una celda: panel con los siete días (capacidad contra planificado) y la lista de tareas de esa semana, con `IdChip`, solicitud, fechas, horas que caen en la semana y estado.
- Panel de alertas: personas sobrecargadas en las próximas semanas, tareas con datos faltantes (enlace a la tarea en Planificación) y atrasado por persona.
- «Mi semana»: la propia persona, sin matriz.
- Edición del horario: diálogo por persona con los siete días, entrada, salida y almuerzo, total semanal calculado en vivo y fecha de vigencia. Plantilla por defecto y excepciones globales: sección aparte para el jefe.
- Textos, ayudas y errores en español con tildes; accesible y utilizable en móvil.

## 11. Despliegue y datos

- Migración aditiva con las tablas y los parámetros `CAPACITY_PARAM`; el PR lo declara y el despliegue lo aplica según `70-despliegue.md`, con respaldo previo y ensayo de la migración.
- Carga inicial: la plantilla por defecto de 42 h (lunes a jueves 7:30 a 17:00, viernes 7:30 a 16:30, 1 h de almuerzo) y los festivos de Colombia de 2027. Las cargas se hacen desde la plataforma, no en el código.
- Los usuarios de prueba (`Integrante Generico`, `Jefe Generico`, `Lider Generico`) figuran activos en producción y entrarían a la matriz. Antes de liberar, desactivarlos o confirmar que deben verse; es una acción de datos, no de código.
- Piloto con un grupo pequeño (cuatro o cinco personas) antes de abrirlo a todos, y contraste con la percepción del jefe.

## 12. Pruebas

- Jest: la función pura de reparto y utilización (casos de la sección 9, cruce de semanas, versiones de horario, excepciones, atrasado, datos faltantes); servicios con alcance por rol; validaciones de los DTO.
- `node --test` en el MCP: cobertura de operaciones nuevas (tool o exclusión motivada).
- Playwright: abrir la matriz, abrir el detalle de una celda y editar el horario de una persona.

## 13. Fases siguientes

| Fase | Contenido |
|------|-----------|
| 2 | Ausencias por persona (vacaciones, permisos) sobre la tabla ya existente. |
| 3 | Impacto en la capacidad al enviar o autorizar un plan (advertencia, sin bloquear), capa de borradores y aviso por notificación al pasar del 100 %. |
| 4 | Retiro o rediseño de la disponibilidad y asignaciones mensuales, con la decisión D4 tomada con datos de uso. |

## 14. Riesgos

- Si alguien omite fechas u horas en una tarea, esa tarea no pesa. Las alertas de datos faltantes lo hacen visible, y conviene que Planificación pida las horas al autorizar (decisión aparte).
- El horario base no es dedicación a proyectos: reuniones y soporte consumen parte de las 42 h. `FACTOR_DEDICACION` lo ajusta; arrancar en 100 % y calibrar con el piloto.
- Las fechas de tarea se toman como días completos. Una tarea cuyo inicio y fin caen el mismo día pesa todo ese día.
