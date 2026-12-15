import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HeaderResponse, setPaginationHeaders } from '../../../common/pagination/pagination';
import { PAGINATION_RESPONSE_HEADERS } from '../../../common/pagination/pagination-openapi';
import { MeetingService } from './meeting.service';
import { MeetingMinutesMailService } from './meeting-minutes-mail.service';
import { MeetingMinutesPdfService } from './meeting-minutes-pdf.service';
import {
  MinutesMailPreviewDto,
  SendMinutesDto,
  SendMinutesResultDto,
} from './dto/send-minutes.dto';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
import { ListMeetingsDto } from './dto/list-meetings.dto';
import { MeetingResponseDto } from './dto/meeting-response.dto';
import {
  ListMeetingCommitmentsOpenDto,
  MeetingCommitmentsOpenDto,
} from './dto/meeting-commitments-open.dto';
import { CurrentActor } from '../../auth/current-actor.decorator';
import { CurrentActor as CurrentActorType } from '../../auth/current-actor';
import { CurrentUserGuard } from '../../auth/current-user.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { RoleCode } from '../../auth/role-code';

/**
 * API REST de reuniones (design §3). Los 3 roles tienen el modulo; alcance en el
 * service (404 fuera). Participantes limitados a las personas del proceso de la reunión (400 si no lo son).
 */
@ApiTags('meetings')
@Controller('meetings')
@UseGuards(CurrentUserGuard, RolesGuard)
@Roles(RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE)
export class MeetingController {
  constructor(
    private readonly meetingService: MeetingService,
    private readonly minutesMail: MeetingMinutesMailService,
    private readonly minutesPdfService: MeetingMinutesPdfService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista reuniones en alcance con filtros opcionales, búsqueda q (título, responsable, código o título de la solicitud relacionada), orden por fecha (dir) y paginación page/pageSize. Sin page ni pageSize devuelve el listado completo con un tope de 1000 filas. La respuesta es siempre un arreglo; el total tras filtros llega en la cabecera X-Total-Count.',
  })
  @ApiResponse({
    status: 200,
    description: 'Reuniones (la página pedida o hasta 1000 filas).',
    type: [MeetingResponseDto],
    headers: PAGINATION_RESPONSE_HEADERS,
  })
  @ApiResponse({ status: 400, description: 'Filtros o paginación inválidos.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  async list(
    @CurrentActor() actor: CurrentActorType,
    @Query() filters: ListMeetingsDto,
    @Res({ passthrough: true }) res: HeaderResponse,
  ): Promise<MeetingResponseDto[]> {
    const result = await this.meetingService.list(actor, filters);
    setPaginationHeaders(res, result);
    return result.rows;
  }

  @Get('commitments-open')
  @ApiOperation({
    summary: 'Compromisos abiertos de mis reuniones (seguimiento con semáforo de vencimiento).',
  })
  @ApiResponse({ status: 200, description: 'Compromisos abiertos.', type: MeetingCommitmentsOpenDto })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  commitmentsOpen(
    @CurrentActor() actor: CurrentActorType,
    @Query() filters: ListMeetingCommitmentsOpenDto,
  ) {
    return this.meetingService.commitmentsOpen(actor, filters);
  }

  @Post()
  @ApiOperation({ summary: 'Crea una reunion (estado inicial BORRADOR). Si no se indica responsable, lo es quien crea el acta cuando pertenece al proceso.' })
  @ApiBody({ type: CreateMeetingDto })
  @ApiResponse({ status: 201, description: 'Reunion creada.', type: MeetingResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos, participante que no es del proceso de la reunión o proceso inexistente (jefe de área).' })
  @ApiResponse({ status: 403, description: 'El actor no pertenece al proceso indicado.' })
  @ApiResponse({ status: 404, description: 'Referencia fuera de alcance.' })
  create(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: CreateMeetingDto,
  ) {
    return this.meetingService.create(actor, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una reunion con participantes.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Reunion.', type: MeetingResponseDto })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  get(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meetingService.get(actor, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita una reunion (incluye set de participantes).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateMeetingDto })
  @ApiResponse({ status: 200, description: 'Reunion actualizada.', type: MeetingResponseDto })
  @ApiResponse({ status: 400, description: 'Datos invalidos o participante que no es del proceso de la reunión.' })
  @ApiResponse({ status: 403, description: 'Solo el responsable, el líder del proceso o el jefe de área editan el acta.' })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'El acta está cerrada.' })
  update(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMeetingDto,
  ) {
    return this.meetingService.update(actor, id, dto);
  }

  @Post(':id/close')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cierra el acta (responsable, líder del proceso o jefe).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Acta cerrada.', type: MeetingResponseDto })
  @ApiResponse({ status: 403, description: 'Sin permiso para cerrar el acta.' })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  @ApiResponse({ status: 400, description: 'Falta la duración de la reunión.' })
  @ApiResponse({ status: 400, description: 'Falta la duración de la reunión.' })
  @ApiResponse({ status: 409, description: 'Acta ya cerrada o sin decisiones ni compromisos.' })
  close(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meetingService.close(actor, id);
  }

  @Get(':id/minutes-mail')
  @ApiOperation({
    summary:
      'Estado y vista previa del envío del acta por correo: si el correo está habilitado, asunto, destinatarios por defecto, omitidos con su motivo, tope de destinatarios y último envío. Solo quien puede editar el acta, con el acta cerrada.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Vista previa del envío.', type: MinutesMailPreviewDto })
  @ApiResponse({ status: 403, description: 'Solo el responsable, el líder del proceso o el jefe de área.' })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'El acta sigue abierta.' })
  minutesMailPreview(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.minutesMail.preview(actor, id);
  }

  @Get(':id/minutes.pdf')
  @ApiOperation({
    summary:
      'Descarga el acta de la reunión en PDF (el mismo documento que se adjunta al correo): datos de la reunión, participantes, agenda, decisiones, compromisos y observaciones. Mismo alcance de lectura del acta; sirve con el acta abierta o cerrada.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiProduces('application/pdf')
  @ApiResponse({
    status: 200,
    description: 'Archivo PDF del acta (Content-Disposition con el nombre Acta_<titulo>_<fecha>.pdf).',
    content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
  })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  async minutesPdf(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<StreamableFile> {
    const file = await this.minutesPdfService.pdfFor(actor, id);
    return new StreamableFile(file.content, {
      type: 'application/pdf',
      disposition: `attachment; filename="${file.fileName}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      length: file.content.length,
    });
  }

  @Post(':id/send-minutes')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Envía el acta cerrada por correo (un correo por destinatario, con el acta en el cuerpo). Sin listas, va a los destinatarios marcados por defecto; permite elegir personas de GIBO y agregar correos externos solo para este envío. Registra auditoría y el último envío. Responde cuántos se enviaron, cuáles fallaron y cuáles se omitieron.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: SendMinutesDto })
  @ApiResponse({ status: 200, description: 'Resultado del envío.', type: SendMinutesResultDto })
  @ApiResponse({ status: 400, description: 'Correo externo inválido, destinatario no permitido, sin destinatarios o más del máximo por envío.' })
  @ApiResponse({ status: 403, description: 'Solo el responsable, el líder del proceso o el jefe de área.' })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'El acta sigue abierta o el correo no está configurado.' })
  sendMinutes(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMinutesDto,
  ) {
    return this.minutesMail.send(actor, id, dto);
  }

  @Post(':id/reopen')  @HttpCode(200)
  @ApiOperation({ summary: 'Reabre un acta cerrada (líder del proceso o jefe).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Acta reabierta.', type: MeetingResponseDto })
  @ApiResponse({ status: 403, description: 'Sin permiso para reabrir el acta.' })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'El acta ya está abierta.' })
  reopen(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meetingService.reopen(actor, id);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Borra un acta abierta sin compromisos (cascade de participantes).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Reunion borrada.' })
  @ApiResponse({ status: 403, description: 'Solo el responsable, el líder del proceso o el jefe de área eliminan el acta.' })
  @ApiResponse({ status: 404, description: 'Reunion fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'Acta cerrada, con compromisos o con tiempo registrado en una bitácora.' })
  remove(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.meetingService.remove(actor, id);
  }
}
