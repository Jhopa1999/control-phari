import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ISO_DATE_PATTERN } from './capacity-date';

/** Largo máximo del motivo de una excepción (UI §16.11). */
export const EXCEPTION_REASON_MAX = 120;

/** Alta de una excepción global de calendario (festivo o medio día). */
export class CreateCapacityExceptionDto {
  @ApiProperty({ type: String, format: 'date', description: 'Primer día (YYYY-MM-DD).', example: '2026-12-25' })
  @Matches(ISO_DATE_PATTERN, { message: 'La fecha inicial debe tener el formato YYYY-MM-DD.' })
  dateFrom!: string;

  @ApiProperty({ type: String, format: 'date', description: 'Último día, inclusive (YYYY-MM-DD).', example: '2026-12-25' })
  @Matches(ISO_DATE_PATTERN, { message: 'La fecha final debe tener el formato YYYY-MM-DD.' })
  dateTo!: string;

  @ApiProperty({ type: Number, minimum: 0, maximum: 100, description: 'Porcentaje de la jornada que se trabaja: 0 = no se trabaja, 50 = medio día.', example: 0 })
  @Type(() => Number)
  @IsInt({ message: 'El porcentaje debe ser un número entero.' })
  @Min(0, { message: 'El porcentaje va de 0 a 100.' })
  @Max(100, { message: 'El porcentaje va de 0 a 100.' })
  workPercent!: number;

  @ApiProperty({ type: String, minLength: 1, maxLength: EXCEPTION_REASON_MAX, description: 'Motivo, por ejemplo «Navidad».', example: 'Navidad' })
  @IsString({ message: 'El motivo es obligatorio.' })
  @MinLength(1, { message: 'El motivo es obligatorio.' })
  @MaxLength(EXCEPTION_REASON_MAX, { message: 'El motivo no puede superar 120 caracteres.' })
  reason!: string;
}

/** Edición parcial de una excepción global. */
export class UpdateCapacityExceptionDto {
  @ApiPropertyOptional({ type: String, format: 'date', description: 'Primer día (YYYY-MM-DD).' })
  @IsOptional()
  @Matches(ISO_DATE_PATTERN, { message: 'La fecha inicial debe tener el formato YYYY-MM-DD.' })
  dateFrom?: string;

  @ApiPropertyOptional({ type: String, format: 'date', description: 'Último día, inclusive (YYYY-MM-DD).' })
  @IsOptional()
  @Matches(ISO_DATE_PATTERN, { message: 'La fecha final debe tener el formato YYYY-MM-DD.' })
  dateTo?: string;

  @ApiPropertyOptional({ type: Number, minimum: 0, maximum: 100, description: 'Porcentaje de la jornada que se trabaja.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El porcentaje debe ser un número entero.' })
  @Min(0, { message: 'El porcentaje va de 0 a 100.' })
  @Max(100, { message: 'El porcentaje va de 0 a 100.' })
  workPercent?: number;

  @ApiPropertyOptional({ type: String, minLength: 1, maxLength: EXCEPTION_REASON_MAX, description: 'Motivo.' })
  @IsOptional()
  @IsString({ message: 'El motivo es obligatorio.' })
  @MinLength(1, { message: 'El motivo es obligatorio.' })
  @MaxLength(EXCEPTION_REASON_MAX, { message: 'El motivo no puede superar 120 caracteres.' })
  reason?: string;
}

/** Rango de `GET /capacity/exceptions` (las excepciones que lo solapan). */
export class ListCapacityExceptionsDto {
  @ApiProperty({ type: String, format: 'date', description: 'Desde (YYYY-MM-DD).', example: '2026-12-01' })
  @Matches(ISO_DATE_PATTERN, { message: 'La fecha «from» debe tener el formato YYYY-MM-DD.' })
  from!: string;

  @ApiProperty({ type: String, format: 'date', description: 'Hasta, inclusive (YYYY-MM-DD).', example: '2026-12-31' })
  @Matches(ISO_DATE_PATTERN, { message: 'La fecha «to» debe tener el formato YYYY-MM-DD.' })
  to!: string;
}

/** Excepción de calendario (respuesta). */
export class CapacityExceptionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'null = global (festivo o medio día). Las ausencias por persona llegan en la fase 2.' })
  userId!: string | null;

  @ApiProperty({ type: String, format: 'date' })
  dateFrom!: string;

  @ApiProperty({ type: String, format: 'date' })
  dateTo!: string;

  @ApiProperty({ type: Number, description: 'Porcentaje de la jornada que se trabaja (0 a 100).' })
  workPercent!: number;

  @ApiProperty({ type: String })
  reason!: string;
}
