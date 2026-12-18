import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
  PROJECT_NOTE_MENTION_IDS_MAX,
  PROJECT_NOTE_TYPES,
  RESTRICTION_CLOSED_BY,
  RESTRICTION_ORIGINS,
  TIMELINE_PAGE_SIZE_MAX,
  TIMELINE_SCOPES,
} from '../project-note.constants';

// ------------------------------------------------------------------ entrada

/** Nota nueva en la bitácora de una solicitud. */
export class CreateProjectNoteDto {
  @ApiProperty({
    type: String,
    description:
      'Texto de la nota (1 a NOTA_MAX_CARACTERES, 4000 por defecto), texto plano sin HTML. Se recorta.',
  })
  @IsString()
  @MaxLength(20000)
  body!: string;

  @ApiPropertyOptional({
    enum: PROJECT_NOTE_TYPES,
    description:
      'Tipo de la nota. Por defecto COMENTARIO, o RESTRICCION si el objeto tiene un periodo de restricción abierto. RESTRICCION solo vale dentro de un periodo abierto (400 si no lo hay). Las respuestas son siempre COMENTARIO.',
  })
  @IsOptional()
  @IsIn(PROJECT_NOTE_TYPES)
  type?: (typeof PROJECT_NOTE_TYPES)[number];

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Nota raíz a la que se responde (un solo nivel, del mismo objeto).',
  })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: PROJECT_NOTE_MENTION_IDS_MAX,
    description:
      'Personas mencionadas con @. Solo cuentan las activas que pueden ver la solicitud; las demás se ignoran.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PROJECT_NOTE_MENTION_IDS_MAX)
  @IsUUID('all', { each: true })
  mentionUserIds?: string[];
}

/** Nota nueva en la bitácora de una tarea. */
export class CreateTaskNoteDto extends CreateProjectNoteDto {
  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description:
      'Periodo de restricción abierto de la tarea al que se asocia la nota. Si se omite y hay un periodo abierto, la API lo asocia sola. 409 si ese periodo ya no está abierto.',
  })
  @IsOptional()
  @IsUUID()
  restrictionPeriodId?: string;
}

/** Edición del texto de una nota (autor, dentro de la ventana de edición). */
export class EditProjectNoteDto {
  @ApiProperty({ type: String, description: 'Texto nuevo de la nota.' })
  @IsString()
  @MaxLength(20000)
  body!: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: PROJECT_NOTE_MENTION_IDS_MAX,
    description:
      'Personas mencionadas tras la edición. Si se omite se conservan las actuales. A quien ya estaba mencionado no se le vuelve a notificar.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PROJECT_NOTE_MENTION_IDS_MAX)
  @IsUUID('all', { each: true })
  mentionUserIds?: string[];
}

/** Filtros de las líneas de tiempo. */
export class ListTimelineDto {
  @ApiPropertyOptional({
    type: String,
    example: 'notes,system,restrictions',
    description:
      'Qué incluir, separado por comas: notes (notas), system (eventos del sistema tomados de la auditoría) y restrictions (apertura y cierre de periodos). Por defecto todo.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  include?: string;

  @ApiPropertyOptional({ enum: PROJECT_NOTE_TYPES, description: 'Solo notas de este tipo (no afecta a los eventos).' })
  @IsOptional()
  @IsIn(PROJECT_NOTE_TYPES)
  type?: (typeof PROJECT_NOTE_TYPES)[number];

  @ApiPropertyOptional({
    enum: TIMELINE_SCOPES,
    description:
      'Solo en la solicitud: project (el proyecto) o project+tasks (el proyecto y sus tareas, por defecto). El «+» debe ir codificado como %2B en la URL.',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/ /g, '+') : value))
  @IsIn(TIMELINE_SCOPES)
  scope?: (typeof TIMELINE_SCOPES)[number];

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Solo en la solicitud: limita la línea de tiempo a una tarea de su plan.',
  })
  @IsOptional()
  @IsUUID()
  taskId?: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Cursor opaco que devuelve la página anterior (nextCursor) para pedir la siguiente.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: TIMELINE_PAGE_SIZE_MAX, description: 'Elementos por página (30 por defecto).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TIMELINE_PAGE_SIZE_MAX)
  limit?: number;
}

/** Filtros del listado de periodos de restricción. */
export class ListRestrictionsDto {
  @ApiPropertyOptional({
    enum: TIMELINE_SCOPES,
    description:
      'Solo en la solicitud: project (los de la solicitud) o project+tasks (también los de sus tareas, por defecto). El «+» debe ir codificado como %2B.',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/ /g, '+') : value))
  @IsIn(TIMELINE_SCOPES)
  scope?: (typeof TIMELINE_SCOPES)[number];

  @ApiPropertyOptional({ enum: ['all', 'open', 'closed'], description: 'Periodos a devolver (todos por defecto).' })
  @IsOptional()
  @IsIn(['all', 'open', 'closed'])
  status?: 'all' | 'open' | 'closed';
}

// ---------------------------------------------------------------- respuesta

export class ProjectNotePersonDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  name!: string;
}

export class ProjectNoteRefDto {
  @ApiProperty({ enum: ['REQUEST', 'TASK'], description: 'Qué se citó.' })
  kind!: 'REQUEST' | 'TASK';

  @ApiProperty({ type: String, description: 'ID visible citado (PRY-0042 o PRY-0042-T07).' })
  code!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Id del elemento citado; nulo si la tarea ya se eliminó o la persona que lee no puede verla.',
  })
  id!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Título del elemento citado; nulo si no existe o la persona que lee no puede verlo.',
  })
  title!: string | null;
}

export class ProjectNoteDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  requestId!: string;

  @ApiProperty({ type: String, description: 'ID visible de la solicitud (PRY-0042).' })
  requestCode!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Tarea de la nota; nulo si es del proyecto.' })
  taskId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'ID visible de la tarea (PRY-0042-T07).' })
  taskCode!: string | null;

  @ApiProperty({ type: Boolean, description: 'La tarea de la nota ya no existe en el plan (la nota se conserva).' })
  taskDeleted!: boolean;

  @ApiProperty({ enum: PROJECT_NOTE_TYPES })
  type!: (typeof PROJECT_NOTE_TYPES)[number];

  @ApiProperty({ type: String, nullable: true, description: 'Texto de la nota; nulo si fue eliminada.' })
  body!: string | null;

  @ApiProperty({ type: Boolean, description: 'La nota fue eliminada (borrado lógico).' })
  deleted!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  deletedAt!: Date | null;

  @ApiProperty({ type: String, nullable: true, description: 'Quién la eliminó.' })
  deletedByName!: string | null;

  @ApiProperty({ type: ProjectNotePersonDto })
  author!: ProjectNotePersonDto;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: Boolean, description: 'La nota fue editada (tiene versiones anteriores).' })
  edited!: boolean;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  editedAt!: Date | null;

  @ApiProperty({ type: Number, description: 'Versiones anteriores guardadas.' })
  revisionCount!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Nota raíz a la que responde.' })
  parentId!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Periodo de restricción al que pertenece.' })
  restrictionPeriodId!: string | null;

  @ApiProperty({ type: [ProjectNotePersonDto], description: 'Personas mencionadas.' })
  mentions!: ProjectNotePersonDto[];

  @ApiProperty({ type: [ProjectNoteRefDto], description: 'Tareas y solicitudes citadas en el texto.' })
  refs!: ProjectNoteRefDto[];

  @ApiProperty({
    type: () => [ProjectNoteDto],
    description: 'Respuestas de la nota raíz, de la más antigua a la más reciente (vacío en una respuesta).',
  })
  replies!: ProjectNoteDto[];

  @ApiProperty({ type: Boolean, description: 'La persona puede editarla (autor, dentro de la ventana y proyecto abierto).' })
  canEdit!: boolean;

  @ApiProperty({ type: Boolean, description: 'La persona puede eliminarla (autor o jefe de área, proyecto abierto).' })
  canDelete!: boolean;

  @ApiProperty({ type: Boolean, description: 'La persona puede responder (proyecto abierto y nota no eliminada).' })
  canReply!: boolean;
}

export class ProjectNoteRevisionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, description: 'Texto anterior de la nota.' })
  body!: string;

  @ApiProperty({ type: String, format: 'date-time', description: 'Cuándo se reemplazó esta versión.' })
  editedAt!: Date;

  @ApiProperty({ type: ProjectNotePersonDto, description: 'Quién hizo la edición.' })
  editedBy!: ProjectNotePersonDto;
}

export class ProjectNoteRevisionListDto {
  @ApiProperty({ type: [ProjectNoteRevisionDto], description: 'Versiones anteriores, la más reciente primero. Vacío si la nota fue eliminada.' })
  items!: ProjectNoteRevisionDto[];
}

export class RestrictionPeriodDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  requestId!: string;

  @ApiProperty({ type: String })
  requestCode!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Tarea bloqueada; nulo si es de la solicitud.' })
  taskId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  taskCode!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Título de la tarea; nulo si ya no existe.' })
  taskTitle!: string | null;

  @ApiProperty({ type: Boolean })
  taskDeleted!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  startedAt!: Date;

  @ApiProperty({ type: ProjectNotePersonDto, nullable: true })
  startedBy!: ProjectNotePersonDto | null;

  @ApiProperty({ type: String, description: 'Motivo del bloqueo.' })
  reason!: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  endedAt!: Date | null;

  @ApiProperty({ type: ProjectNotePersonDto, nullable: true })
  endedBy!: ProjectNotePersonDto | null;

  @ApiProperty({ type: String, nullable: true, description: 'Nota de cierre o texto «cerrado por cambio de estado».' })
  closingNote!: string | null;

  @ApiProperty({ enum: RESTRICTION_CLOSED_BY, nullable: true, description: 'Cómo se cerró; nulo si sigue abierto.' })
  closedBy!: (typeof RESTRICTION_CLOSED_BY)[number] | null;

  @ApiProperty({ enum: RESTRICTION_ORIGINS, description: 'MIGRACION: periodo creado al desplegar la bitácora para un bloqueo ya vigente.' })
  origin!: (typeof RESTRICTION_ORIGINS)[number];

  @ApiProperty({ type: Boolean })
  open!: boolean;

  @ApiProperty({ type: Number, description: 'Días calendario con un decimal, desde el inicio hasta el fin (o hasta hoy si sigue abierto).' })
  durationDays!: number;

  @ApiProperty({ type: Number, description: 'Notas de seguimiento escritas en el periodo (sin contar el motivo ni las eliminadas).' })
  notesCount!: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Fecha de la última nota de seguimiento.' })
  lastNoteAt!: Date | null;
}

export class RestrictionListDto {
  @ApiProperty({ type: [RestrictionPeriodDto], description: 'Abiertos primero (los más antiguos arriba) y luego cerrados (los más recientes arriba).' })
  items!: RestrictionPeriodDto[];

  @ApiProperty({ type: Number, description: 'Periodos abiertos entre los que cumplen el alcance (sin importar `status`).' })
  openCount!: number;
}

export class TimelineEventDto {
  @ApiProperty({ type: String, description: 'Identificador estable del evento.' })
  id!: string;

  @ApiProperty({
    enum: ['SOLICITUD', 'TRIAGE', 'PRIORIZACION', 'APROBACION', 'PLAN', 'BLOQUEO', 'TAREA', 'CIERRE', 'RESTRICCION'],
    description: 'Familia del evento, para el icono y el filtro.',
  })
  category!: string;

  @ApiProperty({ type: String, description: 'Texto corto en español.' })
  text!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  actorUserId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  actorName!: string | null;

  @ApiProperty({ type: String, description: 'ID visible de la solicitud.' })
  requestCode!: string;

  @ApiProperty({ type: String, nullable: true, description: 'ID visible de la tarea si el evento es de una tarea.' })
  taskCode!: string | null;
}

export class TimelineItemDto {
  @ApiProperty({ type: String, description: 'Clave única del elemento en la línea de tiempo.' })
  key!: string;

  @ApiProperty({ enum: ['NOTE', 'EVENT', 'RESTRICTION_OPENED', 'RESTRICTION_CLOSED'] })
  kind!: 'NOTE' | 'EVENT' | 'RESTRICTION_OPENED' | 'RESTRICTION_CLOSED';

  @ApiProperty({ type: String, format: 'date-time', description: 'Fecha con la que se ordena.' })
  at!: Date;

  @ApiPropertyOptional({ type: ProjectNoteDto, description: 'Presente cuando kind es NOTE.' })
  note?: ProjectNoteDto;

  @ApiPropertyOptional({
    type: Boolean,
    description: 'La nota es de otro objeto y cita a este («Mencionada desde…»); no se duplica.',
  })
  viaReference?: boolean;

  @ApiPropertyOptional({ type: TimelineEventDto, description: 'Presente en los eventos del sistema y en los de restricción.' })
  event?: TimelineEventDto;

  @ApiPropertyOptional({ type: RestrictionPeriodDto, description: 'Presente en los eventos de restricción.' })
  restriction?: RestrictionPeriodDto;
}

export class TimelinePageDto {
  @ApiProperty({ type: [TimelineItemDto], description: 'De la fecha más reciente a la más antigua.' })
  items!: TimelineItemDto[];

  @ApiProperty({ type: String, nullable: true, description: 'Cursor de la página siguiente; nulo si no hay más.' })
  nextCursor!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Por qué no se puede escribir (proyecto cerrado, retirado o eliminado); nulo si se puede.' })
  writeBlockedReason!: string | null;

  @ApiProperty({ type: Boolean, description: 'La nota de cierre de una restricción es obligatoria (parámetro CIERRE_RESTRICCION_OBLIGATORIO).' })
  closingNoteRequired!: boolean;
}
