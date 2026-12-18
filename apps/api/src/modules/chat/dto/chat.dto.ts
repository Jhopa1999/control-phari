import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  CHAT_DESCRIPTION_MAX,
  CHAT_MENTION_IDS_MAX,
  CHAT_NAME_MAX,
  CHAT_PAGE_SIZE_MAX,
  CHAT_VISIBILITIES,
} from '../chat.constants';

/** Convierte 'true'/'false' de la query en booleano. */
const toBoolean = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

// ------------------------------------------------------------------ entrada

export class OpenDirectDto {
  @ApiProperty({ format: 'uuid', description: 'Persona con la que se abre el mensaje directo.' })
  @IsUUID()
  userId!: string;
}

export class CreateConversationDto {
  @ApiProperty({ enum: ['GRUPO', 'CANAL'], description: 'Los directos se abren con POST /chat/direct.' })
  @IsIn(['GRUPO', 'CANAL'])
  type!: 'GRUPO' | 'CANAL';

  @ApiPropertyOptional({
    type: String,
    maxLength: CHAT_NAME_MAX,
    description: 'Obligatorio en un canal (2 a 60 caracteres); opcional en un grupo.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ type: String, maxLength: CHAT_DESCRIPTION_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(CHAT_DESCRIPTION_MAX)
  description?: string;

  @ApiPropertyOptional({
    enum: CHAT_VISIBILITIES,
    description:
      'Solo en canales (por defecto PRIVADO). Crear un canal PUBLICO exige la capacidad chat.channel.public.create.',
  })
  @IsOptional()
  @IsIn(CHAT_VISIBILITIES)
  visibility?: 'PUBLICO' | 'PRIVADO';

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Canal de solo anuncios: publican el dueño, el jefe de área y el líder de proceso.',
  })
  @IsOptional()
  @IsBoolean()
  announceOnly?: boolean;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'Personas que se añaden además de quien crea. Un grupo necesita al menos dos.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID(undefined, { each: true })
  memberIds?: string[];
}

export class UpdateConversationDto {
  @ApiPropertyOptional({ type: String, maxLength: CHAT_NAME_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ type: String, maxLength: CHAT_DESCRIPTION_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(CHAT_DESCRIPTION_MAX)
  description?: string;

  @ApiPropertyOptional({ type: Boolean, description: 'Solo en canales.' })
  @IsOptional()
  @IsBoolean()
  announceOnly?: boolean;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'Archivar (true) o desarchivar (false) un canal. Lo hace el dueño o el jefe de área.',
  })
  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  @ApiPropertyOptional({ format: 'uuid', description: 'Cede la propiedad a otro miembro.' })
  @IsOptional()
  @IsUUID()
  ownerUserId?: string;
}

export class AddMembersDto {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID(undefined, { each: true })
  userIds!: string[];
}

export class SendMessageDto {
  @ApiProperty({
    type: String,
    description:
      'Texto plano de 1 a MENSAJE_MAX_CARACTERES caracteres. La web lo renderiza sin inyectar HTML.',
  })
  @IsString()
  @MaxLength(20000)
  body!: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'Personas elegidas en el autocompletado de @persona. Se ignoran las que no son miembros. @canal y @aqui se detectan en el texto.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(CHAT_MENTION_IDS_MAX)
  @IsUUID(undefined, { each: true })
  mentionUserIds?: string[];
}

export class EditMessageDto extends SendMessageDto {}

export class MarkReadDto {
  @ApiProperty({ format: 'uuid', description: 'Último mensaje leído de la conversación.' })
  @IsUUID()
  messageId!: string;
}

export class ListMessagesDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Devuelve los mensajes anteriores a este (cursor).' })
  @IsOptional()
  @IsUUID()
  before?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Devuelve los mensajes posteriores a este (recuperación tras reconectar).',
  })
  @IsOptional()
  @IsUUID()
  after?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: CHAT_PAGE_SIZE_MAX, description: 'Por defecto 50.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(CHAT_PAGE_SIZE_MAX)
  limit?: number;
}

export class ListConversationsDto {
  @ApiPropertyOptional({ type: Boolean, description: 'true lista las archivadas; por defecto las activas.' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  archived?: boolean;
}

export class ListChannelsDto {
  @ApiPropertyOptional({ type: String, description: 'Texto contenido en el nombre del canal.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, description: 'Página (desde 1).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: CHAT_PAGE_SIZE_MAX, description: 'Por defecto 25.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(CHAT_PAGE_SIZE_MAX)
  pageSize?: number;
}

export class ListPeopleDto {
  @ApiPropertyOptional({ type: String, description: 'Texto contenido en el nombre de la persona.' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

// ---------------------------------------------------------------- respuesta

export class ChatPersonDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: Boolean, description: 'false: la web muestra el nombre con «(inactivo)».' })
  active!: boolean;
}

export class ChatMemberDto extends ChatPersonDto {
  @ApiProperty({ enum: ['DUENO', 'MIEMBRO'] })
  role!: 'DUENO' | 'MIEMBRO';

  @ApiProperty({ type: String, format: 'date-time' })
  joinedAt!: Date;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Hasta qué mensaje leyó. Solo se informa en directos (para «Leído»); nulo en lo demás.',
  })
  lastReadMessageId!: string | null;
}

export class ChatMentionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  userId!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ enum: ['PERSONA', 'CANAL', 'AQUI'] })
  kind!: 'PERSONA' | 'CANAL' | 'AQUI';
}

export class ChatMessageDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  conversationId!: string;

  @ApiProperty({ enum: ['USUARIO', 'SISTEMA'] })
  kind!: 'USUARIO' | 'SISTEMA';

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Nulo en mensajes del sistema.' })
  authorUserId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  authorName!: string | null;

  @ApiProperty({ type: Boolean, description: 'false: la web muestra el nombre con «(inactivo)».' })
  authorActive!: boolean;

  @ApiProperty({ type: String, description: 'Vacío si el mensaje fue eliminado.' })
  body!: string;

  @ApiProperty({ type: Boolean })
  deleted!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  editedAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: [ChatMentionDto] })
  mentions!: ChatMentionDto[];

  @ApiProperty({
    type: Boolean,
    description:
      'Puedes editarlo ahora: es tuyo, está dentro de la ventana de edición y la conversación admite escribir. La API sigue respondiendo 409 si la ventana vence entre medias.',
  })
  canEdit!: boolean;

  @ApiProperty({
    type: Boolean,
    description: 'Puedes eliminarlo: es tuyo, no está eliminado y la conversación admite escribir.',
  })
  canDelete!: boolean;
}

export class ChatMessagePageDto {
  @ApiProperty({ type: [ChatMessageDto], description: 'En orden cronológico (el más antiguo primero).' })
  items!: ChatMessageDto[];

  @ApiProperty({
    type: Boolean,
    description: 'Con `before` o sin cursor: hay mensajes más antiguos. Con `after`: hay más recientes.',
  })
  hasMore!: boolean;
}

export class ChatLastMessageDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['USUARIO', 'SISTEMA'] })
  kind!: 'USUARIO' | 'SISTEMA';

  @ApiProperty({ type: String, nullable: true })
  authorName!: string | null;

  @ApiProperty({ type: String, description: 'Vacío si fue eliminado.' })
  body!: string;

  @ApiProperty({ type: Boolean })
  deleted!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class ChatConversationDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['DIRECTO', 'GRUPO', 'CANAL'] })
  type!: 'DIRECTO' | 'GRUPO' | 'CANAL';

  @ApiProperty({ enum: CHAT_VISIBILITIES, nullable: true, description: 'Solo en canales.' })
  visibility!: 'PUBLICO' | 'PRIVADO' | null;

  @ApiProperty({
    type: String,
    description:
      'Nombre para mostrar: en un directo, el de la otra persona; en un grupo sin nombre, el de sus miembros.',
  })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Proceso del canal automático.' })
  processId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Código del proceso del canal automático.' })
  processCode!: string | null;

  @ApiProperty({ type: Boolean })
  announceOnly!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  archivedAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastMessageAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: ChatLastMessageDto, nullable: true })
  lastMessage!: ChatLastMessageDto | null;

  @ApiProperty({ type: Number, description: 'Mensajes de otras personas sin leer.' })
  unreadCount!: number;

  @ApiProperty({ type: Number, description: 'Menciones tuyas sin leer.' })
  mentionCount!: number;

  @ApiProperty({ type: Number })
  memberCount!: number;

  @ApiProperty({ type: Boolean, description: 'false: canal público que se está explorando.' })
  isMember!: boolean;

  @ApiProperty({ enum: ['DUENO', 'MIEMBRO'], nullable: true })
  myRole!: 'DUENO' | 'MIEMBRO' | null;

  @ApiProperty({ type: Boolean, description: 'Puedes publicar ahora (miembro, no archivada, y si es de anuncios, con permiso).' })
  canPost!: boolean;

  @ApiProperty({ type: ChatPersonDto, nullable: true, description: 'La otra persona, en un directo.' })
  otherUser!: ChatPersonDto | null;
}

export class ChatConversationPermissionsDto {
  @ApiProperty({ type: Boolean, description: 'Puedes publicar ahora.' })
  canPost!: boolean;

  @ApiProperty({ type: Boolean, description: 'Puedes renombrar y editar la descripción.' })
  canRename!: boolean;

  @ApiProperty({ type: Boolean, description: 'Puedes añadir personas.' })
  canInvite!: boolean;

  @ApiProperty({ type: Boolean, description: 'Puedes quitar a otras personas.' })
  canRemoveMembers!: boolean;

  @ApiProperty({ type: Boolean, description: 'Puedes archivar o desarchivar el canal.' })
  canArchive!: boolean;

  @ApiProperty({ type: Boolean, description: 'Puedes salir de la conversación.' })
  canLeave!: boolean;

  @ApiProperty({ type: Boolean, description: 'Puedes usar @canal en esta conversación.' })
  canMentionChannel!: boolean;
}

export class ChatConversationLimitsDto {
  @ApiProperty({ type: Number, description: 'Largo máximo de un mensaje (parámetro MENSAJE_MAX_CARACTERES).' })
  maxMessageLength!: number;
}

export class ChatConversationDetailDto extends ChatConversationDto {
  @ApiProperty({ type: ChatConversationPermissionsDto, description: 'Lo que la persona puede hacer en la conversación.' })
  permissions!: ChatConversationPermissionsDto;

  @ApiProperty({
    enum: ['ARCHIVED', 'ANNOUNCE_ONLY', 'NOT_MEMBER', 'PEER_INACTIVE'],
    nullable: true,
    description: 'Motivo por el que no se puede escribir; nulo si se puede. La web lo muestra en lugar del compositor.',
  })
  postBlock!: 'ARCHIVED' | 'ANNOUNCE_ONLY' | 'NOT_MEMBER' | 'PEER_INACTIVE' | null;

  @ApiProperty({ type: ChatConversationLimitsDto })
  limits!: ChatConversationLimitsDto;

  @ApiProperty({
    type: [ChatMemberDto],
    description: 'Miembros actuales. Vacío si no eres miembro (solo se informa memberCount).',
  })
  members!: ChatMemberDto[];
}

export class ChatChannelDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  description!: string | null;

  @ApiProperty({ type: Boolean })
  announceOnly!: boolean;

  @ApiProperty({ type: Number })
  memberCount!: number;

  @ApiProperty({ type: Boolean })
  isMember!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastMessageAt!: Date | null;
}

export class ChatChannelPageDto {
  @ApiProperty({ type: [ChatChannelDto] })
  items!: ChatChannelDto[];

  @ApiProperty({ type: Number })
  total!: number;

  @ApiProperty({ type: Number })
  page!: number;

  @ApiProperty({ type: Number })
  pageSize!: number;

  @ApiProperty({ type: Boolean })
  hasMore!: boolean;
}

export class ChatUnreadDto {
  @ApiProperty({ type: Number, description: 'Total de mensajes sin leer en las conversaciones no archivadas.' })
  total!: number;

  @ApiProperty({ type: Number, description: 'Menciones sin leer.' })
  mentions!: number;
}
