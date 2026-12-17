import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { MAX_WEEKS } from '../weekly/capacity-params';
import {
  DATA_GAP_REASONS,
  DataGapReason,
  WEEK_STATES,
  WeekState,
} from '../weekly/capacity-weekly.calc';
import { ISO_DATE_PATTERN, USER_ID_OR_ME_PATTERN } from './capacity-date';

const USER_ID_OR_ME_MESSAGE = 'La persona debe ser un UUID o «me».';

/** Query de `GET /capacity/weekly`. */
export class WeeklyQueryDto {
  @ApiPropertyOptional({ type: String, format: 'date', description: 'Primera semana (YYYY-MM-DD); se lleva al lunes de esa semana. Por defecto, el lunes actual.', example: '2026-12-21' })
  @IsOptional()
  @Matches(ISO_DATE_PATTERN, { message: 'La semana debe tener el formato YYYY-MM-DD.' })
  weekStart?: string;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: MAX_WEEKS, description: 'Número de semanas (por defecto, el parámetro SEMANAS_VISTA).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'El número de semanas debe ser un entero.' })
  @Min(1, { message: 'El número de semanas va de 1 a 26.' })
  @Max(MAX_WEEKS, { message: 'El número de semanas va de 1 a 26.' })
  weeks?: number;

  @ApiPropertyOptional({ type: String, description: 'Solo esta persona (UUID) o «me» para quien consulta. Se interseca con el alcance.', example: 'me' })
  @IsOptional()
  @Matches(USER_ID_OR_ME_PATTERN, { message: USER_ID_OR_ME_MESSAGE })
  userId?: string;
}

/** Query de `GET /capacity/weekly/detail`. */
export class WeeklyDetailQueryDto {
  @ApiProperty({ type: String, description: 'Persona (UUID) o «me».', example: 'me' })
  @Matches(USER_ID_OR_ME_PATTERN, { message: USER_ID_OR_ME_MESSAGE })
  userId!: string;

  @ApiProperty({ type: String, format: 'date', description: 'Semana (YYYY-MM-DD); se lleva al lunes de esa semana.', example: '2026-12-21' })
  @Matches(ISO_DATE_PATTERN, { message: 'La semana debe tener el formato YYYY-MM-DD.' })
  weekStart!: string;
}

/** Parámetros vigentes de Maestras (CAPACITY_PARAM). */
export class CapacityParamsDto {
  @ApiProperty({ type: Number, description: 'Porcentaje planificable de la jornada.', example: 100 })
  factorDedicacion!: number;

  @ApiProperty({ type: Number, description: 'Utilización menor o igual: HOLGURA.', example: 70 })
  umbralHolgura!: number;

  @ApiProperty({ type: Number, description: 'Utilización desde aquí hasta 100: EN_LIMITE.', example: 90 })
  umbralLimite!: number;

  @ApiProperty({ type: Number, description: 'Semanas que muestra la matriz.', example: 6 })
  semanasVista!: number;
}

export class WeekRangeDto {
  @ApiProperty({ type: String, format: 'date', description: 'Lunes.' })
  weekStart!: string;

  @ApiProperty({ type: String, format: 'date', description: 'Domingo.' })
  weekEnd!: string;
}

/** Una celda de la matriz: persona y semana. */
export class WeekCellDto extends WeekRangeDto {
  @ApiProperty({ type: Number, description: 'Horas de capacidad de la semana (horario × excepciones × factor).' })
  capacidad!: number;

  @ApiProperty({ type: Number, description: 'Horas restantes planificadas que caen en la semana.' })
  planificado!: number;

  @ApiProperty({ type: Number, nullable: true, description: 'planificado / capacidad × 100, con un decimal; null si la capacidad es 0.' })
  utilizacion!: number | null;

  @ApiProperty({ enum: WEEK_STATES, nullable: true, description: 'Estado de la semana; null cuando capacidad y planificado son 0.' })
  estado!: WeekState | null;

  @ApiProperty({ type: Number, description: 'Días cuyo planificado supera su capacidad.' })
  diasSobreCapacidad!: number;

  @ApiProperty({ type: Boolean, description: 'Algún día de la semana tiene festivo o medio día.' })
  semanaTieneExcepcion!: boolean;
}

export class OverdueSummaryDto {
  @ApiProperty({ type: Number, description: 'Horas restantes de tareas cuyo fin es anterior al lunes actual.' })
  horas!: number;

  @ApiProperty({ type: Number, description: 'Cantidad de esas tareas.' })
  tareas!: number;
}

/** Datos de la persona comunes a la matriz y al detalle. */
export class WeeklyPersonBaseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  userId!: string;

  @ApiProperty({ type: String })
  userName!: string;

  @ApiProperty({ type: Boolean, description: 'Hoy rige la plantilla por defecto (sin horario propio).' })
  usaPlantillaPorDefecto!: boolean;

  @ApiProperty({ type: Number, description: 'Total semanal del horario vigente hoy.' })
  horasSemanales!: number;

  @ApiProperty({ type: String, format: 'date', nullable: true, description: 'Fecha desde la que rige el horario vigente hoy.' })
  vigenteDesde!: string | null;
}

export class WeeklyPersonDto extends WeeklyPersonBaseDto {
  @ApiProperty({ type: OverdueSummaryDto, description: 'Atrasado: no suma a ninguna semana.' })
  atrasado!: OverdueSummaryDto;

  @ApiProperty({ type: [WeekCellDto], description: 'Una celda por semana pedida.' })
  celdas!: WeekCellDto[];
}

/** Respuesta de `GET /capacity/weekly`. */
export class WeeklyResponseDto {
  @ApiProperty({ type: CapacityParamsDto })
  parametros!: CapacityParamsDto;

  @ApiProperty({ type: String, format: 'date', description: 'Lunes de la semana actual (UTC).' })
  semanaActual!: string;

  @ApiProperty({ type: [WeekRangeDto], description: 'Semanas de la matriz, en orden.' })
  semanas!: WeekRangeDto[];

  @ApiProperty({ type: [WeeklyPersonDto], description: 'Personas en alcance, ordenadas por nombre. El integrante solo recibe su fila.' })
  personas!: WeeklyPersonDto[];
}

export class WeekDayExceptionDto {
  @ApiProperty({ type: String })
  motivo!: string;

  @ApiProperty({ type: Number })
  workPercent!: number;
}

export class WeekDayDto {
  @ApiProperty({ type: String, format: 'date' })
  fecha!: string;

  @ApiProperty({ type: Number })
  capacidad!: number;

  @ApiProperty({ type: Number })
  planificado!: number;

  @ApiProperty({ type: Boolean, description: 'El planificado del día supera su capacidad.' })
  sobreCapacidad!: boolean;

  @ApiProperty({ type: Boolean, description: 'El horario trabaja ese día (antes de excepciones).' })
  laborable!: boolean;

  @ApiProperty({ type: WeekDayExceptionDto, nullable: true, description: 'Festivo o medio día que aplica.' })
  excepcion!: WeekDayExceptionDto | null;
}

export class WeekTaskDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'PRY-0008-T07' })
  code!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  requestId!: string;

  @ApiProperty({ type: String, example: 'PRY-0008' })
  requestCode!: string;

  @ApiProperty({ type: String })
  requestTitle!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  phaseId!: string;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  startDate!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  endDate!: string | null;

  @ApiProperty({ type: Number, description: 'Avance (0 a 100).' })
  progress!: number;

  @ApiProperty({ type: String, description: 'Estado de la tarea.' })
  status!: string;

  @ApiProperty({ type: Number, description: 'Horas de la tarea que caen en esta semana.' })
  horasEnSemana!: number;

  @ApiProperty({ type: Number, description: 'Horas restantes de la tarea (estimación × (100 − avance) / 100).' })
  horasRestantes!: number;

  @ApiProperty({ type: Boolean, description: 'Sus fechas caen en días sin jornada; se cargó al primer día laborable.' })
  fueraDeHorario!: boolean;
}

/** Respuesta de `GET /capacity/weekly/detail`: la celda, sus días y sus tareas. */
export class WeeklyDetailResponseDto extends WeeklyPersonBaseDto {
  @ApiProperty({ type: WeekCellDto })
  celda!: WeekCellDto;

  @ApiProperty({ type: [WeekDayDto], description: 'Los siete días, de lunes a domingo.' })
  dias!: WeekDayDto[];

  @ApiProperty({ type: [WeekTaskDto], description: 'Tareas con horas en la semana; sus horasEnSemana suman el planificado de la celda.' })
  tareas!: WeekTaskDto[];
}

/** Fila de `GET /capacity/data-gaps`. */
export class DataGapDto {
  @ApiProperty({ type: String, format: 'uuid' })
  taskId!: string;

  @ApiProperty({ type: String, example: 'PRY-0042-T07' })
  taskCode!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  requestId!: string;

  @ApiProperty({ type: String, example: 'PRY-0042' })
  requestCode!: string;

  @ApiProperty({ type: String })
  requestTitle!: string;

  @ApiProperty({ type: String, format: 'uuid' })
  phaseId!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Nombre del responsable, si lo hay.' })
  responsableNombre!: string | null;

  @ApiProperty({ enum: DATA_GAP_REASONS, isArray: true, description: 'Motivos: sin responsable, sin fechas o sin horas estimadas.' })
  motivos!: DataGapReason[];
}
