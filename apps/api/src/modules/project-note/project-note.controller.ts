import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../auth/current-actor.decorator';
import { CurrentActor as CurrentActorType } from '../auth/current-actor';
import { CurrentUserGuard } from '../auth/current-user.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  CreateProjectNoteDto,
  CreateTaskNoteDto,
  EditProjectNoteDto,
  ListRestrictionsDto,
  ListTimelineDto,
  ProjectNoteDto,
  ProjectNoteRevisionListDto,
  RestrictionListDto,
  TimelinePageDto,
} from './dto/project-note.dto';
import { ProjectNoteTimelineService } from './project-note-timeline.service';
import { ProjectNoteService } from './project-note.service';

const ID_PARAM = { name: 'id', format: 'uuid' } as const;

/**
 * Bitácora del proyecto (BL-095): notas con trazabilidad, línea de tiempo y
 * periodos de restricción de una solicitud y de sus tareas. Abierta a todas las
 * personas con sesión; qué solicitudes ve cada una lo decide el alcance de
 * lectura compartido (404 fuera de alcance). El ADMIN no amplía el alcance.
 */
@ApiTags('project-notes')
@Controller()
@UseGuards(CurrentUserGuard, RolesGuard)
export class ProjectNoteController {
  constructor(
    private readonly notes: ProjectNoteService,
    private readonly timeline: ProjectNoteTimelineService,
  ) {}

  // ------------------------------------------------------------ línea de tiempo

  @Get('requests/:id/timeline')
  @ApiOperation({
    summary:
      'Línea de tiempo del proyecto: notas con sus respuestas, notas de otros objetos que lo citan, eventos del sistema (de la auditoría) y apertura y cierre de restricciones, de la más reciente a la más antigua, paginada por cursor.',
  })
  @ApiParam({ ...ID_PARAM, description: 'Id de la solicitud.' })
  @ApiResponse({ status: 200, type: TimelinePageDto })
  @ApiResponse({ status: 400, description: 'Filtro o cursor no válido.' })
  @ApiResponse({ status: 404, description: 'La solicitud no existe o está fuera de alcance.' })
  requestTimeline(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ListTimelineDto,
  ): Promise<TimelinePageDto> {
    return this.timeline.requestTimeline(actor, id, query);
  }

  @Get('tasks/:id/timeline')
  @ApiOperation({
    summary:
      'Línea de tiempo de la tarea: sus notas, las notas de otros objetos que la citan, sus eventos de estado, responsable y fechas, y sus periodos de restricción.',
  })
  @ApiParam({ ...ID_PARAM, description: 'Id de la tarea.' })
  @ApiResponse({ status: 200, type: TimelinePageDto })
  @ApiResponse({ status: 400, description: 'Filtro o cursor no válido.' })
  @ApiResponse({ status: 404, description: 'La tarea no existe o su solicitud está fuera de alcance.' })
  taskTimeline(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ListTimelineDto,
  ): Promise<TimelinePageDto> {
    return this.timeline.taskTimeline(actor, id, query);
  }

  // --------------------------------------------------------------------- notas

  @Post('requests/:id/notes')
  @ApiOperation({ summary: 'Escribe una nota (o una respuesta) en la bitácora de la solicitud.' })
  @ApiParam({ ...ID_PARAM, description: 'Id de la solicitud.' })
  @ApiBody({ type: CreateProjectNoteDto })
  @ApiResponse({ status: 201, type: ProjectNoteDto })
  @ApiResponse({ status: 400, description: 'Texto vacío o demasiado largo, tipo no válido o respuesta a una nota de otro objeto.' })
  @ApiResponse({ status: 404, description: 'La solicitud no existe o está fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'El proyecto está cerrado, retirado o eliminado (solo lectura).' })
  @ApiResponse({ status: 429, description: 'Demasiadas notas en el último minuto.' })
  createOnRequest(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateProjectNoteDto,
  ): Promise<ProjectNoteDto> {
    return this.notes.createOnRequest(actor, id, dto);
  }

  @Post('tasks/:id/notes')
  @ApiOperation({
    summary:
      'Escribe una nota (o una respuesta) en la bitácora de la tarea. Si la tarea tiene una restricción abierta, la nota queda asociada a ese periodo.',
  })
  @ApiParam({ ...ID_PARAM, description: 'Id de la tarea.' })
  @ApiBody({ type: CreateTaskNoteDto })
  @ApiResponse({ status: 201, type: ProjectNoteDto })
  @ApiResponse({ status: 400, description: 'Texto vacío o demasiado largo, tipo no válido o respuesta a una nota de otro objeto.' })
  @ApiResponse({ status: 404, description: 'La tarea no existe o su solicitud está fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'Proyecto de solo lectura o la restricción indicada ya no está abierta.' })
  @ApiResponse({ status: 429, description: 'Demasiadas notas en el último minuto.' })
  createOnTask(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateTaskNoteDto,
  ): Promise<ProjectNoteDto> {
    return this.notes.createOnTask(actor, id, dto);
  }

  @Patch('project-notes/:id')
  @ApiOperation({
    summary:
      'Edita el texto de una nota. Solo el autor, dentro de la ventana EDICION_MINUTOS; guarda la versión anterior.',
  })
  @ApiParam({ ...ID_PARAM, description: 'Id de la nota.' })
  @ApiBody({ type: EditProjectNoteDto })
  @ApiResponse({ status: 200, type: ProjectNoteDto })
  @ApiResponse({ status: 400, description: 'Texto vacío o demasiado largo.' })
  @ApiResponse({ status: 403, description: 'La nota es de otra persona.' })
  @ApiResponse({ status: 404, description: 'La nota no existe o su proyecto está fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'Venció la ventana de edición, la nota fue eliminada o el proyecto es de solo lectura.' })
  edit(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: EditProjectNoteDto,
  ): Promise<ProjectNoteDto> {
    return this.notes.edit(actor, id, dto);
  }

  @Delete('project-notes/:id')
  @ApiOperation({
    summary:
      'Elimina una nota de forma lógica (queda «Nota eliminada por…» y el evento en auditoría). Solo el autor o el jefe de área; nadie la borra de forma definitiva.',
  })
  @ApiParam({ ...ID_PARAM, description: 'Id de la nota.' })
  @ApiResponse({ status: 200, type: ProjectNoteDto })
  @ApiResponse({ status: 403, description: 'Solo el autor o el jefe de área.' })
  @ApiResponse({ status: 404, description: 'La nota no existe o su proyecto está fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'El proyecto es de solo lectura.' })
  remove(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ProjectNoteDto> {
    return this.notes.remove(actor, id);
  }

  @Get('project-notes/:id/revisions')
  @ApiOperation({ summary: 'Versiones anteriores de una nota editada (vacío si la nota fue eliminada).' })
  @ApiParam({ ...ID_PARAM, description: 'Id de la nota.' })
  @ApiResponse({ status: 200, type: ProjectNoteRevisionListDto })
  @ApiResponse({ status: 404, description: 'La nota no existe o su proyecto está fuera de alcance.' })
  revisions(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ProjectNoteRevisionListDto> {
    return this.notes.revisions(actor, id);
  }

  // -------------------------------------------------------------- restricciones

  @Get('requests/:id/restrictions')
  @ApiOperation({
    summary:
      'Periodos de restricción de la solicitud (y de sus tareas con scope=project+tasks): abiertos primero, con duración en días y conteo de notas de seguimiento.',
  })
  @ApiParam({ ...ID_PARAM, description: 'Id de la solicitud.' })
  @ApiResponse({ status: 200, type: RestrictionListDto })
  @ApiResponse({ status: 404, description: 'La solicitud no existe o está fuera de alcance.' })
  requestRestrictions(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ListRestrictionsDto,
  ): Promise<RestrictionListDto> {
    return this.timeline.requestRestrictions(actor, id, query);
  }

  @Get('tasks/:id/restrictions')
  @ApiOperation({ summary: 'Periodos de restricción de la tarea: abiertos primero, con duración y notas de seguimiento.' })
  @ApiParam({ ...ID_PARAM, description: 'Id de la tarea.' })
  @ApiResponse({ status: 200, type: RestrictionListDto })
  @ApiResponse({ status: 404, description: 'La tarea no existe o su solicitud está fuera de alcance.' })
  taskRestrictions(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ListRestrictionsDto,
  ): Promise<RestrictionListDto> {
    return this.timeline.taskRestrictions(actor, id, query);
  }
}
