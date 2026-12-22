import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { REQUIREMENT_SCOPES, REQUIREMENT_STATUSES } from '../closure-requirements';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toBool = ({ value }: { value: unknown }): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

/** Requisito de documento de cierre configurado (Administración > Documentos de cierre). */
export class ClosureRequirementDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: REQUIREMENT_SCOPES, description: 'BASE: se exige a todo proyecto; PROCESO: solo a los de ese proceso.' })
  scope!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Proceso del requisito (nulo si es BASE).' })
  processId!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'BI', description: 'Código del proceso (nulo si es BASE).' })
  processCode!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Nombre del proceso (nulo si es BASE).' })
  processName!: string | null;

  @ApiProperty({ type: String, example: 'Manual técnico' })
  name!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Texto de ayuda para quien carga el documento.' })
  instructions!: string | null;

  @ApiProperty({ type: Boolean, description: 'Tiene archivo guía o plantilla descargable.' })
  hasGuide!: boolean;

  @ApiProperty({ type: String, nullable: true })
  guideFileName!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  guideSizeBytes!: number | null;

  @ApiProperty({ type: Number })
  sortOrder!: number;

  @ApiProperty({ type: Boolean })
  active!: boolean;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Procesos donde este requisito BASE está excluido (vacío en los de proceso).',
  })
  excludedProcessIds!: string[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

/** Filtros de GET /closure/requirements. */
export class ListClosureRequirementsDto {
  @ApiPropertyOptional({ enum: REQUIREMENT_SCOPES, description: 'Filtra por alcance.' })
  @IsOptional()
  @IsIn(REQUIREMENT_SCOPES)
  scope?: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', description: 'Filtra los requisitos propios de un proceso.' })
  @IsOptional()
  @IsUUID()
  processId?: string;

  @ApiPropertyOptional({ type: Boolean, description: 'Filtra por estado activo.' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  active?: boolean;
}

/** Entrada para crear un requisito (solo JEFE_AREA). */
export class CreateClosureRequirementDto {
  @ApiProperty({ enum: REQUIREMENT_SCOPES })
  @IsIn(REQUIREMENT_SCOPES, { message: 'El alcance debe ser BASE o PROCESO.' })
  scope!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', description: 'Obligatorio si el alcance es PROCESO; debe omitirse si es BASE.' })
  @IsOptional()
  @IsUUID()
  processId?: string;

  @ApiProperty({ type: String, maxLength: 150, example: 'Contrato de datos' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre del documento es obligatorio.' })
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ type: String, maxLength: 2000, description: 'Texto de ayuda para quien carga el documento.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  instructions?: string;

  @ApiPropertyOptional({ type: Number, minimum: 0, maximum: 9999, description: 'Orden de aparición (menor primero).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;
}

/** Entrada para editar, ordenar, activar o desactivar un requisito (solo JEFE_AREA). */
export class UpdateClosureRequirementDto {
  @ApiPropertyOptional({ type: String, maxLength: 150 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'El nombre del documento es obligatorio.' })
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ type: String, maxLength: 2000, description: 'Texto vacío borra la ayuda.' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  instructions?: string;

  @ApiPropertyOptional({ type: Number, minimum: 0, maximum: 9999 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;

  @ApiPropertyOptional({ type: Boolean, description: 'Activa o desactiva el requisito (no se borra).' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/** Procesos donde un requisito BASE queda excluido (reemplaza el conjunto actual). */
export class SetClosureRequirementExclusionsDto {
  @ApiProperty({ type: [String], format: 'uuid', maxItems: 100, description: 'Procesos donde NO se exige el requisito base.' })
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  processIds!: string[];
}

/** Respuesta de una descarga prefirmada. */
export class ClosureFileDownloadDto {
  @ApiProperty({ type: String, description: 'URL temporal de descarga.' })
  url!: string;

  @ApiProperty({ type: Number, description: 'Segundos de vigencia de la URL.' })
  expiresInSeconds!: number;
}

/** Documento ligado a un requisito dentro del checklist de un proyecto. */
export class ClosureRequirementDocumentDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, example: 'DOC-0012' })
  code!: string;

  @ApiProperty({ type: String })
  title!: string;

  @ApiProperty({ type: String, description: 'Estado del documento (DocStatus).' })
  status!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Motivo del rechazo, si lo hubo.' })
  reviewReason!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Versión vigente.' })
  versionId!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  versionNumber!: number | null;

  @ApiProperty({ enum: ['TEXTO', 'ARCHIVO', 'ENLACE'], nullable: true })
  kind!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Nombre del archivo (kind ARCHIVO).' })
  fileName!: string | null;

  @ApiProperty({ type: Number, nullable: true })
  sizeBytes!: number | null;

  @ApiProperty({ type: String, nullable: true, description: 'URL externa (kind ENLACE).' })
  linkUrl!: string | null;
}

/** Un requisito del proyecto con su documento y estado. */
export class ClosureRequirementItemDto {
  @ApiProperty({ type: String, format: 'uuid' })
  requirementId!: string;

  @ApiProperty({ type: String })
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  instructions!: string | null;

  @ApiProperty({ enum: REQUIREMENT_SCOPES })
  scope!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  processId!: string | null;

  @ApiProperty({ type: Boolean })
  hasGuide!: boolean;

  @ApiProperty({ type: String, nullable: true })
  guideFileName!: string | null;

  @ApiProperty({ enum: REQUIREMENT_STATUSES, description: 'Pendiente, Cargado, En aprobación, Rechazado o Aprobado.' })
  status!: string;

  @ApiProperty({ type: ClosureRequirementDocumentDto, nullable: true })
  document!: ClosureRequirementDocumentDto | null;
}

/** Progreso del checklist de documentos de cierre. */
export class ClosureRequirementsProgressDto {
  @ApiProperty({ type: Number })
  total!: number;

  @ApiProperty({ type: Number })
  approved!: number;

  @ApiProperty({ type: Number, description: 'Porcentaje aprobado (100 si no se exige nada).' })
  percent!: number;
}

/** Checklist de documentos de cierre de un proyecto. */
export class ClosureChecklistDto {
  @ApiProperty({ type: String, format: 'uuid' })
  requestId!: string;

  @ApiProperty({ type: String, example: 'PRY-0012' })
  requestCode!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Activo base de la solicitud, donde se guardan los documentos de cierre.' })
  assetId!: string | null;

  @ApiProperty({ type: [ClosureRequirementItemDto] })
  items!: ClosureRequirementItemDto[];

  @ApiProperty({ type: ClosureRequirementsProgressDto })
  progress!: ClosureRequirementsProgressDto;
}
/** Requisito pendiente de un proyecto, tal como lo lista «Mi trabajo». */
export class PendingClosureDocumentItemDto {
  @ApiProperty({ type: String, format: 'uuid' })
  requirementId!: string;
  @ApiProperty({ type: String, example: 'Manual técnico' })
  name!: string;
  @ApiProperty({ enum: REQUIREMENT_SCOPES })
  scope!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Proceso del requisito (nulo si es BASE).' })
  processId!: string | null;
  @ApiProperty({ enum: REQUIREMENT_STATUSES, description: 'Pendiente, Cargado o Rechazado (los aprobados y en aprobación no se listan).' })
  status!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Documento ligado, si ya se cargó.' })
  documentId!: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Motivo del rechazo, si lo hubo.' })
  reviewReason!: string | null;
}

/** Proyecto con documentos de cierre pendientes para quien consulta. */
export class PendingClosureDocumentsProjectDto {
  @ApiProperty({ type: String, format: 'uuid' })
  requestId!: string;
  @ApiProperty({ type: String, example: 'PRY-0042' })
  requestCode!: string;
  @ApiProperty({ type: String })
  requestTitle!: string;
  @ApiProperty({ type: Boolean, description: 'Algún requisito del proyecto está rechazado.' })
  hasRejected!: boolean;
  @ApiProperty({ type: ClosureRequirementsProgressDto, description: 'Progreso del proyecto completo (no solo de lo que le toca a quien consulta).' })
  progress!: ClosureRequirementsProgressDto;
  @ApiProperty({ type: [PendingClosureDocumentItemDto], description: 'Requisitos que a quien consulta le toca cargar o corregir; los rechazados primero.' })
  items!: PendingClosureDocumentItemDto[];
}

/** Documentos de cierre pendientes en los procesos de quien consulta. */
export class PendingClosureDocumentsDto {
  @ApiProperty({ type: Number, description: 'Número de documentos pendientes (suma de los items de todos los proyectos).' })
  totalDocuments!: number;
  @ApiProperty({ type: [PendingClosureDocumentsProjectDto], description: 'Proyectos con rechazados primero y luego por menor avance.' })
  projects!: PendingClosureDocumentsProjectDto[];
}