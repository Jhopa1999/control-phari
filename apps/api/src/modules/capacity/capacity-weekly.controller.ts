import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import { CurrentActor } from '../auth/current-actor.decorator';
import { CurrentActor as CurrentActorType } from '../auth/current-actor';
import { CurrentUserGuard } from '../auth/current-user.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { RoleCode } from '../auth/role-code';
import {
  CapacityScheduleService,
  DEFAULT_SCHEDULE_ID,
} from './capacity-schedule.service';
import { CapacityWeeklyService } from './capacity-weekly.service';
import {
  CapacityExceptionDto,
  CreateCapacityExceptionDto,
  ListCapacityExceptionsDto,
  UpdateCapacityExceptionDto,
} from './dto/capacity-exception.dto';
import {
  ScheduleVersionDto,
  SchedulesResponseDto,
  UpsertWorkScheduleDto,
} from './dto/work-schedule.dto';
import {
  DataGapDto,
  WeeklyDetailQueryDto,
  WeeklyDetailResponseDto,
  WeeklyQueryDto,
  WeeklyResponseDto,
} from './dto/weekly.dto';

/**
 * Capacidad semanal (BL-087): horarios de trabajo, festivos y medios días,
 * matriz persona por semanas, detalle de una celda y datos faltantes del plan.
 * Las lecturas son para los tres roles con su alcance; las escrituras se
 * restringen por método. Las rutas estáticas (`weekly/detail`) van antes de
 * las paramétricas.
 */
@ApiTags('capacity')
@Controller('capacity')
@UseGuards(CurrentUserGuard, RolesGuard)
@Roles(RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE)
export class CapacityWeeklyController {
  constructor(
    private readonly scheduleService: CapacityScheduleService,
    private readonly weeklyService: CapacityWeeklyService,
  ) {}

  @Get('weekly')
  @ApiOperation({
    summary:
      'Matriz de capacidad semanal: por persona y semana, capacidad (horario × festivos × factor de dedicación), horas planificadas de planes autorizados, utilización, estado y días sobre capacidad, más el atrasado por persona. El integrante solo ve su fila; userId=me filtra a quien consulta.',
  })
  @ApiResponse({ status: 200, description: 'Matriz semanal.', type: WeeklyResponseDto })
  @ApiResponse({ status: 400, description: 'Parámetros inválidos.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  weekly(@CurrentActor() actor: CurrentActorType, @Query() query: WeeklyQueryDto) {
    return this.weeklyService.weekly(actor, query);
  }

  @Get('weekly/detail')
  @ApiOperation({
    summary:
      'Detalle de una celda de la matriz: los siete días (capacidad, planificado, festivo) y las tareas con las horas que caen en la semana. Las horas de las tareas suman el planificado de la celda.',
  })
  @ApiResponse({ status: 200, description: 'Detalle de la semana.', type: WeeklyDetailResponseDto })
  @ApiResponse({ status: 400, description: 'Parámetros inválidos.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'La persona está fuera de tu alcance.' })
  detail(@CurrentActor() actor: CurrentActorType, @Query() query: WeeklyDetailQueryDto) {
    return this.weeklyService.detail(actor, query);
  }

  @Get('data-gaps')
  @Roles(RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO)
  @ApiOperation({
    summary:
      'Tareas de planes autorizados vivos, no terminadas, que no pesan en la capacidad por falta de responsable, de fechas o de horas estimadas (los hitos no requieren horas).',
  })
  @ApiResponse({ status: 200, description: 'Tareas con datos faltantes.', type: [DataGapDto] })
  @ApiResponse({ status: 403, description: 'Solo jefe de área y líder de proceso.' })
  dataGaps(@CurrentActor() actor: CurrentActorType) {
    return this.weeklyService.dataGaps(actor);
  }

  @Get('schedules')
  @ApiOperation({
    summary:
      'Horario de trabajo vigente hoy de cada persona en alcance, con su total semanal, y la plantilla por defecto que rige para quien no tiene horario propio.',
  })
  @ApiResponse({ status: 200, description: 'Horarios vigentes.', type: SchedulesResponseDto })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  listSchedules(@CurrentActor() actor: CurrentActorType) {
    return this.scheduleService.listSchedules(actor);
  }

  @Put('schedules/:userId')
  @Roles(RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO)
  @ApiOperation({
    summary:
      'Crea una versión del horario de una persona (o de la plantilla con userId=default) que rige desde effectiveFrom. No edita la anterior. useDefault=true devuelve a la persona a la plantilla. Jefe y líder en su alcance; la plantilla, solo el jefe.',
  })
  @ApiParam({ name: 'userId', description: 'UUID de la persona o «default» para la plantilla por defecto.' })
  @ApiBody({ type: UpsertWorkScheduleDto })
  @ApiResponse({ status: 200, description: 'Versión creada.', type: ScheduleVersionDto })
  @ApiResponse({ status: 400, description: 'Horario inválido (sin días, día repetido, salida antes de la entrada o almuerzo mayor que la jornada).' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente o plantilla editada por alguien que no es jefe.' })
  @ApiResponse({ status: 404, description: 'Persona inexistente o fuera de tu alcance.' })
  @ApiResponse({ status: 409, description: 'Ya existe un horario que rige desde esa fecha.' })
  upsertSchedule(
    @CurrentActor() actor: CurrentActorType,
    @Param('userId') userId: string,
    @Body() dto: UpsertWorkScheduleDto,
  ) {
    if (userId !== DEFAULT_SCHEDULE_ID && !isUUID(userId)) {
      throw new BadRequestException('La persona debe ser un UUID o «default».');
    }
    return this.scheduleService.upsertSchedule(actor, userId, dto);
  }

  @Get('exceptions')
  @ApiOperation({ summary: 'Festivos y medios días globales que solapan el rango pedido.' })
  @ApiResponse({ status: 200, description: 'Excepciones del rango.', type: [CapacityExceptionDto] })
  @ApiResponse({ status: 400, description: 'Rango inválido.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  listExceptions(@Query() query: ListCapacityExceptionsDto) {
    return this.scheduleService.listExceptions(query);
  }

  @Post('exceptions')
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({ summary: 'Registra un festivo o medio día global (solo jefe de área).' })
  @ApiBody({ type: CreateCapacityExceptionDto })
  @ApiResponse({ status: 201, description: 'Excepción creada.', type: CapacityExceptionDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos.' })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  createException(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: CreateCapacityExceptionDto,
  ) {
    return this.scheduleService.createException(actor, dto);
  }

  @Patch('exceptions/:id')
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({ summary: 'Edita un festivo o medio día global (solo jefe de área).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateCapacityExceptionDto })
  @ApiResponse({ status: 200, description: 'Excepción actualizada.', type: CapacityExceptionDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos.' })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  @ApiResponse({ status: 404, description: 'No se encontró la excepción.' })
  updateException(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCapacityExceptionDto,
  ) {
    return this.scheduleService.updateException(actor, id, dto);
  }

  @Delete('exceptions/:id')
  @HttpCode(204)
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({ summary: 'Elimina un festivo o medio día global (solo jefe de área, 204 sin cuerpo).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Excepción eliminada.' })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  @ApiResponse({ status: 404, description: 'No se encontró la excepción.' })
  removeException(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.scheduleService.removeException(actor, id);
  }
}
