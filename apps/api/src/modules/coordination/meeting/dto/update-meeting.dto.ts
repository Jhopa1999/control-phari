import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DATE_PATTERN } from '../../date';
import { IsMultipleOf } from '../../is-multiple-of';
import { RECORD_STATES } from '../../record-state';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const TIME_PATTERN = /^\d{2}:\d{2}$/;

/**
 * Edicion de una reunion (design §3). `participantUserIds`, si se informa,
 * REEMPLAZA el set de participantes (limitado al alcance en el service).
 * `state` admite PATCH libre dentro de RECORD_STATE (sin grafo; §4 Meeting solo
 * modelada).
 */
export class UpdateMeetingDto {
  @ApiPropertyOptional({ type: String, description: 'Titulo.', maxLength: 300 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  title?: string;

  @ApiPropertyOptional({ enum: RECORD_STATES, description: 'Estado (PATCH libre, sin grafo).' })
  @IsOptional()
  @IsIn(RECORD_STATES, { message: 'Estado invalido.' })
  state?: string;

  @ApiPropertyOptional({ type: String, description: 'Fecha (YYYY-MM-DD).', pattern: '^\\d{4}-\\d{2}-\\d{2}$' })
  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'La fecha debe tener el formato YYYY-MM-DD.' })
  meetingDate?: string;

  @ApiPropertyOptional({ type: String, description: 'Hora HH:mm.', pattern: '^\\d{2}:\\d{2}$' })
  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'La hora debe tener el formato HH:mm.' })
  meetingTime?: string;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description:
      'Duración en minutos (múltiplo de 15, entre 15 y 1440). null la borra (solo en borrador). Sobre un acta cerrada se admite como único campo del PATCH.',
    minimum: 15,
    maximum: 1440,
    multipleOf: 15,
  })
  @IsOptional()
  @IsInt({ message: 'La duración debe ser un número entero de minutos.' })
  @Min(15, { message: 'La duración mínima es de 15 minutos.' })
  @Max(1440, { message: 'La duración máxima es de 24 horas.' })
  @IsMultipleOf(15, { message: 'La duración debe ir en pasos de 15 minutos.' })
  durationMinutes?: number | null;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'Reemplaza los participantes: cualquier persona activa de GIBO, sea o no del proceso de la reunión.',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  participantUserIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    maxItems: 30,
    description:
      'Reemplaza los asistentes externos (personas que no existen en GIBO, solo por nombre; hasta 30, 120 caracteres cada uno).',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim() : v)) : value,
  )
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(120, { each: true })
  externalParticipants?: string[];

  @ApiPropertyOptional({ type: String, format: 'uuid', description: 'Responsable.' })
  @IsOptional()
  @IsUUID()
  responsibleUserId?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true, description: 'Solicitud relacionada. null la quita.' })
  @IsOptional()
  @IsUUID()
  relatedRequestId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true, description: '"Proyecto" (Request) relacionado. null lo quita.' })
  @IsOptional()
  @IsUUID()
  relatedProjectRequestId?: string | null;

  @ApiPropertyOptional({ type: String, description: 'Agenda/temas.', maxLength: 5000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  agenda?: string;

  @ApiPropertyOptional({ type: String, description: 'Decisiones/acuerdos.', maxLength: 5000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  decisions?: string;

  @ApiPropertyOptional({ type: String, description: 'Observaciones.', maxLength: 5000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
