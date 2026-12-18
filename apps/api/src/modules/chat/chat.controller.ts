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
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiProduces, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentActor } from '../auth/current-actor.decorator';
import { CurrentActor as CurrentActorType } from '../auth/current-actor';
import { CurrentUserGuard } from '../auth/current-user.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ChatEventsService } from './chat-events.service';
import type { ChatEvent } from './chat-events';
import { ChatConversationsService } from './chat-conversations.service';
import { ChatMessagesService } from './chat-messages.service';
import { ChatUnreadService } from './chat-unread.service';
import { CHAT_HEARTBEAT_MS } from './chat.constants';
import {
  AddMembersDto,
  ChatChannelPageDto,
  ChatConversationDetailDto,
  ChatConversationDto,
  ChatMessageDto,
  ChatMessagePageDto,
  ChatPersonDto,
  ChatUnreadDto,
  CreateConversationDto,
  EditMessageDto,
  ListChannelsDto,
  ListConversationsDto,
  ListMessagesDto,
  ListPeopleDto,
  MarkReadDto,
  OpenDirectDto,
  SendMessageDto,
  UpdateConversationDto,
} from './dto/chat.dto';

/** Parte de la respuesta HTTP (Express) que usa el flujo SSE. */
interface SseResponse {
  writableEnded: boolean;
  status(code: number): unknown;
  setHeader(name: string, value: string): unknown;
  flushHeaders(): void;
  write(chunk: string): boolean;
  end(): void;
  on(event: 'close', listener: () => void): unknown;
}

/** Serializa un evento del chat en el formato Server-Sent Events. */
export function formatChatSse(event: ChatEvent): string {
  return `id: ${event.id}\nevent: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`;
}

/**
 * Chat de GIBO: mensajería entre personas (BL-091, fase 1). Abierto a las
 * cuatro roles; qué conversaciones ve cada persona lo decide la API por
 * membresía (ni el jefe ni el ADMIN leen conversaciones ajenas).
 */
@ApiTags('chat')
@Controller('chat')
@UseGuards(CurrentUserGuard, RolesGuard)
export class ChatController {
  constructor(
    private readonly conversations: ChatConversationsService,
    private readonly messages: ChatMessagesService,
    private readonly unread: ChatUnreadService,
    private readonly events: ChatEventsService,
  ) {}

  @Get('stream')
  @ApiOperation({
    summary:
      'Flujo en tiempo real (text/event-stream) de la persona. Eventos: message.created, message.updated, message.deleted, conversation.updated, conversation.read y unread.changed. Latido cada 25 s.',
  })
  @ApiProduces('text/event-stream')
  @ApiResponse({ status: 200, description: 'Flujo de eventos del chat.' })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  stream(@CurrentActor() actor: CurrentActorType, @Res() res: SseResponse): void {
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    // Nginx no debe bufferizar el flujo.
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write('retry: 5000\n\n');
    const unsubscribe = this.events.subscribe(actor.userId, (event) => {
      if (!res.writableEnded) res.write(formatChatSse(event));
    });
    const heartbeat = setInterval(() => {
      if (!res.writableEnded) res.write(': latido\n\n');
    }, CHAT_HEARTBEAT_MS);
    res.on('close', () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  }

  @Get('unread')
  @ApiOperation({ summary: 'Total de mensajes y menciones sin leer (contador de la cabecera).' })
  @ApiResponse({ status: 200, type: ChatUnreadDto })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  getUnread(@CurrentActor() actor: CurrentActorType): Promise<ChatUnreadDto> {
    return this.unread.totalFor(actor.userId);
  }

  @Get('people')
  @ApiOperation({
    summary: 'Personas activas para iniciar un directo o añadir miembros (solo id y nombre).',
  })
  @ApiResponse({ status: 200, type: [ChatPersonDto] })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  listPeople(@CurrentActor() actor: CurrentActorType, @Query() query: ListPeopleDto): Promise<ChatPersonDto[]> {
    return this.conversations.listPeople(actor, query);
  }

  @Get('channels')
  @ApiOperation({ summary: 'Explora los canales públicos (no archivados), con búsqueda por nombre.' })
  @ApiResponse({ status: 200, type: ChatChannelPageDto })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  listChannels(@CurrentActor() actor: CurrentActorType, @Query() query: ListChannelsDto): Promise<ChatChannelPageDto> {
    return this.conversations.listChannels(actor, query);
  }

  @Post('direct')
  @HttpCode(200)
  @ApiOperation({ summary: 'Abre el mensaje directo con una persona o reutiliza el que ya existe.' })
  @ApiBody({ type: OpenDirectDto })
  @ApiResponse({ status: 200, type: ChatConversationDetailDto })
  @ApiResponse({ status: 400, description: 'Es la propia persona o el identificador no es válido.' })
  @ApiResponse({ status: 404, description: 'La persona no existe o está inactiva.' })
  openDirect(@CurrentActor() actor: CurrentActorType, @Body() dto: OpenDirectDto): Promise<ChatConversationDetailDto> {
    return this.conversations.openDirect(actor, dto.userId);
  }

  @Get('conversations')
  @ApiOperation({
    summary:
      'Mis conversaciones con el último mensaje, no leídos, menciones sin leer y, en directos, la otra persona. Orden por último mensaje. Con archived=true, las archivadas.',
  })
  @ApiResponse({ status: 200, type: [ChatConversationDto] })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  listConversations(
    @CurrentActor() actor: CurrentActorType,
    @Query() query: ListConversationsDto,
  ): Promise<ChatConversationDto[]> {
    return this.conversations.listMine(actor, query);
  }

  @Post('conversations')
  @ApiOperation({
    summary:
      'Crea un grupo (3 a 20 personas) o un canal. Los canales públicos exigen la capacidad chat.channel.public.create.',
  })
  @ApiBody({ type: CreateConversationDto })
  @ApiResponse({ status: 201, type: ChatConversationDetailDto })
  @ApiResponse({ status: 400, description: 'Datos no válidos (nombre, miembros o tope del grupo).' })
  @ApiResponse({ status: 403, description: 'Solo jefe de área y líder de proceso crean canales públicos.' })
  @ApiResponse({ status: 409, description: 'Ya existe un canal público con ese nombre.' })
  createConversation(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: CreateConversationDto,
  ): Promise<ChatConversationDetailDto> {
    return this.conversations.create(actor, dto);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Detalle y miembros de una conversación (miembros, o canal público que se explora).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ChatConversationDetailDto })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  getConversation(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ChatConversationDetailDto> {
    return this.conversations.getOne(actor, id);
  }

  @Patch('conversations/:id')
  @ApiOperation({
    summary: 'Renombra, cambia la descripción o los anuncios, cede la propiedad, archiva o desarchiva (según el rol).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateConversationDto })
  @ApiResponse({ status: 200, type: ChatConversationDetailDto })
  @ApiResponse({ status: 400, description: 'Datos no válidos.' })
  @ApiResponse({ status: 403, description: 'Sin permiso, o es un canal de proceso (automático).' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  @ApiResponse({ status: 409, description: 'Nombre público repetido o conversación archivada.' })
  updateConversation(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateConversationDto,
  ): Promise<ChatConversationDetailDto> {
    return this.conversations.update(actor, id, dto);
  }

  @Post('conversations/:id/members')
  @ApiOperation({ summary: 'Añade personas a un grupo (cualquier miembro) o a un canal (el dueño).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: AddMembersDto })
  @ApiResponse({ status: 201, type: ChatConversationDetailDto })
  @ApiResponse({ status: 400, description: 'Personas no válidas, directo o tope del grupo superado.' })
  @ApiResponse({ status: 403, description: 'Sin permiso, o es un canal de proceso (automático).' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  @ApiResponse({ status: 409, description: 'Conversación archivada.' })
  addMembers(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddMembersDto,
  ): Promise<ChatConversationDetailDto> {
    return this.conversations.addMembers(actor, id, dto);
  }

  @Delete('conversations/:id/members/:userId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Quita a una persona (el dueño) o sale de la conversación (la propia persona).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiResponse({ status: 204, description: 'Miembro quitado.' })
  @ApiResponse({ status: 400, description: 'No se sale de un mensaje directo.' })
  @ApiResponse({ status: 403, description: 'Sin permiso, o es un canal de proceso (automático).' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  @ApiResponse({ status: 409, description: 'Conversación archivada.' })
  async removeMember(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    await this.conversations.removeMember(actor, id, userId);
  }

  @Post('conversations/:id/join')
  @HttpCode(200)
  @ApiOperation({ summary: 'Se une a un canal público.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ChatConversationDetailDto })
  @ApiResponse({ status: 403, description: 'No es un canal público.' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  @ApiResponse({ status: 409, description: 'El canal está archivado.' })
  join(@CurrentActor() actor: CurrentActorType, @Param('id', ParseUUIDPipe) id: string): Promise<ChatConversationDetailDto> {
    return this.conversations.join(actor, id);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({
    summary:
      'Mensajes por cursor, 50 por página: los más recientes (o anteriores a «before»), o los posteriores a «after» para recuperar tras reconectar.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ChatMessagePageDto })
  @ApiResponse({ status: 400, description: 'Cursor no válido.' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  listMessages(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListMessagesDto,
  ): Promise<ChatMessagePageDto> {
    return this.messages.list(actor, id, query);
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Envía un mensaje a la conversación.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: SendMessageDto })
  @ApiResponse({ status: 201, type: ChatMessageDto })
  @ApiResponse({ status: 400, description: 'Mensaje vacío o demasiado largo.' })
  @ApiResponse({ status: 403, description: 'No eres miembro, el canal es de solo anuncios o usas @canal sin permiso.' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  @ApiResponse({ status: 409, description: 'Conversación archivada o la otra persona ya no está activa.' })
  @ApiResponse({ status: 429, description: 'Superaste los mensajes por minuto permitidos.' })
  sendMessage(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ): Promise<ChatMessageDto> {
    return this.messages.send(actor, id, dto);
  }

  @Post('conversations/:id/read')
  @HttpCode(204)
  @ApiOperation({ summary: 'Marca la conversación como leída hasta un mensaje.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: MarkReadDto })
  @ApiResponse({ status: 204, description: 'Lectura registrada.' })
  @ApiResponse({ status: 403, description: 'No eres miembro.' })
  @ApiResponse({ status: 404, description: 'No existe la conversación o el mensaje.' })
  async markRead(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MarkReadDto,
  ): Promise<void> {
    await this.messages.markRead(actor, id, dto.messageId);
  }

  @Patch('messages/:id')
  @ApiOperation({ summary: 'Edita un mensaje propio dentro de la ventana de edición (15 minutos por defecto).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: EditMessageDto })
  @ApiResponse({ status: 200, type: ChatMessageDto })
  @ApiResponse({ status: 400, description: 'Mensaje vacío o demasiado largo.' })
  @ApiResponse({ status: 403, description: 'El mensaje no es tuyo.' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  @ApiResponse({ status: 409, description: 'Fuera de la ventana de edición, eliminado o conversación archivada.' })
  editMessage(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EditMessageDto,
  ): Promise<ChatMessageDto> {
    return this.messages.edit(actor, id, dto);
  }

  @Delete('messages/:id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Elimina un mensaje propio (borrado lógico: queda «Mensaje eliminado» y se audita).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ChatMessageDto })
  @ApiResponse({ status: 403, description: 'El mensaje no es tuyo.' })
  @ApiResponse({ status: 404, description: 'No existe o no tienes acceso.' })
  @ApiResponse({ status: 409, description: 'Conversación archivada.' })
  deleteMessage(@CurrentActor() actor: CurrentActorType, @Param('id', ParseUUIDPipe) id: string): Promise<ChatMessageDto> {
    return this.messages.remove(actor, id);
  }
}
