import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Campos del formulario multipart de POST /documents/upload: crea un documento
 * de un proyecto cuya versión 1 es un archivo (más el campo `file`).
 */
export class UploadDocumentDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Activo del documento (el activo base del proyecto).' })
  @IsUUID()
  assetId!: string;

  @ApiProperty({ type: String, format: 'uuid', description: 'Proyecto (solicitud) al que pertenece el documento (obligatorio para archivos).' })
  @IsUUID()
  requestId!: string;

  @ApiPropertyOptional({ type: String, format: 'uuid', description: 'Documento requerido para el cierre que cubre.' })
  @IsOptional()
  @IsUUID()
  requirementId?: string;

  @ApiProperty({ type: String, maxLength: 300, description: 'Título del documento.' })
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'El titulo es obligatorio.' })
  @MaxLength(300)
  title!: string;

  @ApiPropertyOptional({ type: String, description: 'Categoría (maestra DOC_CATEGORY); con requirementId se fuerza la de cierre.' })
  @IsOptional()
  @IsString()
  categoryCode?: string;

  @ApiProperty({ type: String, format: 'binary', description: 'Archivo (tipos y tamaño según la maestra CIERRE_PARAM).' })
  file!: unknown;
}

/** Cuerpo multipart de POST /documents/:id/versions/upload (nueva versión como archivo). */
export class UploadDocumentVersionDto {
  @ApiProperty({ type: String, format: 'binary', description: 'Archivo (tipos y tamaño según la maestra CIERRE_PARAM).' })
  file!: unknown;
}
