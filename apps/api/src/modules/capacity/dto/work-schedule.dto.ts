import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { ISO_DATE_PATTERN } from './capacity-date';

/** `HH:mm` de 00:00 a 23:59, o 24:00 como fin de jornada. */
export const HHMM_PATTERN = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

/** Día de trabajo de un horario (entrada). ISO: 1 = lunes … 7 = domingo. */
export class ScheduleDayDto {
  @ApiProperty({ type: Number, minimum: 1, maximum: 7, description: 'Día ISO de la semana: 1 = lunes … 7 = domingo.', example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'El día de la semana debe ser un entero.' })
  @Min(1, { message: 'El día de la semana va de 1 (lunes) a 7 (domingo).' })
  @Max(7, { message: 'El día de la semana va de 1 (lunes) a 7 (domingo).' })
  weekday!: number;

  @ApiProperty({ type: String, description: 'Hora de entrada (HH:mm).', example: '07:30' })
  @Matches(HHMM_PATTERN, { message: 'La hora de entrada debe tener el formato HH:mm.' })
  start!: string;

  @ApiProperty({ type: String, description: 'Hora de salida (HH:mm, hasta 24:00).', example: '17:00' })
  @Matches(HHMM_PATTERN, { message: 'La hora de salida debe tener el formato HH:mm.' })
  end!: string;

  @ApiProperty({ type: Number, minimum: 0, description: 'Minutos de almuerzo; deben ser menos que la jornada.', example: 60 })
  @Type(() => Number)
  @IsInt({ message: 'El almuerzo debe ser un número entero de minutos.' })
  @Min(0, { message: 'El almuerzo no puede ser negativo.' })
  breakMinutes!: number;
}

/**
 * Cuerpo de `PUT /capacity/schedules/{userId}`: crea una versión nueva del
 * horario desde `effectiveFrom` (no edita la anterior). Con `useDefault: true`
 * la persona vuelve a la plantilla por defecto desde esa fecha y `days` se
 * ignora; no aplica a la plantilla.
 */
export class UpsertWorkScheduleDto {
  @ApiProperty({ type: String, format: 'date', description: 'Fecha desde la que rige la versión (YYYY-MM-DD). Se admiten fechas pasadas.', example: '2026-12-21' })
  @Matches(ISO_DATE_PATTERN, { message: 'La fecha de vigencia debe tener el formato YYYY-MM-DD.' })
  effectiveFrom!: string;

  @ApiPropertyOptional({ type: Boolean, default: false, description: 'true = la persona usa la plantilla por defecto desde esa fecha (sin días propios).' })
  @IsOptional()
  @IsBoolean({ message: 'useDefault debe ser verdadero o falso.' })
  useDefault?: boolean;

  @ApiPropertyOptional({ type: [ScheduleDayDto], description: 'Días de trabajo (máximo 7, sin repetir el día). Un día ausente no se trabaja. Obligatorio salvo con useDefault.' })
  @IsOptional()
  @IsArray({ message: 'Los días deben ser una lista.' })
  @ArrayMaxSize(7, { message: 'Un horario tiene como máximo 7 días.' })
  @ValidateNested({ each: true })
  @Type(() => ScheduleDayDto)
  days?: ScheduleDayDto[];
}

/** Día de un horario (respuesta), con sus horas netas. */
export class ScheduleDayResponseDto {
  @ApiProperty({ type: Number, description: 'Día ISO de la semana: 1 = lunes … 7 = domingo.' })
  weekday!: number;

  @ApiProperty({ type: String, description: 'Hora de entrada (HH:mm).', example: '07:30' })
  start!: string;

  @ApiProperty({ type: String, description: 'Hora de salida (HH:mm).', example: '17:00' })
  end!: string;

  @ApiProperty({ type: Number, description: 'Minutos de almuerzo.' })
  breakMinutes!: number;

  @ApiProperty({ type: Number, description: 'Horas netas del día (jornada menos almuerzo).', example: 8.5 })
  netHours!: number;
}

/** Versión de un horario (de una persona o la plantilla). */
export class ScheduleVersionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Persona; null = plantilla por defecto.' })
  userId!: string | null;

  @ApiProperty({ type: String, format: 'date', description: 'Rige desde esta fecha (YYYY-MM-DD).' })
  effectiveFrom!: string;

  @ApiProperty({ type: Boolean, description: 'La persona usa la plantilla desde esta fecha (versión sin días).' })
  useDefault!: boolean;

  @ApiProperty({ type: [ScheduleDayResponseDto], description: 'Días de trabajo, de lunes a domingo.' })
  days!: ScheduleDayResponseDto[];

  @ApiProperty({ type: Number, description: 'Total semanal de horas netas.', example: 42 })
  weeklyHours!: number;
}

/** Horario vigente hoy de una persona en alcance. */
export class SchedulePersonDto {
  @ApiProperty({ type: String, format: 'uuid' })
  userId!: string;

  @ApiProperty({ type: String })
  userName!: string;

  @ApiProperty({ type: Boolean, description: 'No tiene horario propio vigente: rige la plantilla por defecto.' })
  usaPlantillaPorDefecto!: boolean;

  @ApiProperty({ type: ScheduleVersionDto, nullable: true, description: 'Versión que rige hoy (la propia o la plantilla); null si no hay ninguna.' })
  horario!: ScheduleVersionDto | null;

  @ApiProperty({ type: Number, description: 'Total semanal del horario vigente (0 si no hay horario).' })
  horasSemanales!: number;

  @ApiProperty({ type: String, format: 'date', nullable: true, description: 'Fecha desde la que rige el horario vigente.' })
  vigenteDesde!: string | null;
}

/** Respuesta de `GET /capacity/schedules`. */
export class SchedulesResponseDto {
  @ApiProperty({ type: ScheduleVersionDto, nullable: true, description: 'Plantilla por defecto vigente hoy; null si no se ha creado.' })
  plantilla!: ScheduleVersionDto | null;

  @ApiProperty({ type: [SchedulePersonDto], description: 'Personas en alcance, ordenadas por nombre.' })
  personas!: SchedulePersonDto[];
}
