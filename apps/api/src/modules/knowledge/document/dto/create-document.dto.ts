import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export const DOCUMENT_CREATE_KINDS = ['TEXTO', 'ENLACE'] as const;
const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/**
 * Entrada para crear un documento (design §3.4). Nace en estado BORRADOR; se
 * crea la version 1 con `content`. `title`/`content` requeridos no vacios tras
 * trim; `content` con tope de 200.000 caracteres (vacio o excedido ⇒ 400).
 */
export class CreateDocumentDto {
  @ApiProperty({ type: String, format: 'uuid', description: 'Activo del documento (requerido).' })
  @IsUUID()
  assetId!: string;

  @ApiProperty({ type: String, description: 'Titulo del documento (requerido).', maxLength: 300 })
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'El titulo es obligatorio.' })
  @MaxLength(300)
  title!: string;

  @ApiPropertyOptional({ type: String, description: 'Categoria (maestra DOC_CATEGORY).' })
  @IsOptional()
  @IsString()
  categoryCode?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description: 'Proyecto (solicitud) al que pertenece el documento, p. ej. documentación de cierre.',
  })
  @IsOptional()
  @IsUUID()
  requestId?: string;

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    description:
      'Documento requerido para el cierre que cubre (BL-099). Exige requestId, que el requisito aplique al proyecto y un documento de tipo ENLACE (los archivos van por POST /documents/upload). Fuerza la categoría de cierre.',
  })
  @IsOptional()
  @IsUUID()
  requirementId?: string;

  @ApiPropertyOptional({
    enum: DOCUMENT_CREATE_KINDS,
    description: 'TEXTO (Markdown, por defecto) o ENLACE (URL externa). Los archivos se cargan con POST /documents/upload.',
  })
  @IsOptional()
  @IsIn(DOCUMENT_CREATE_KINDS, { message: 'El tipo debe ser TEXTO o ENLACE.' })
  kind?: 'TEXTO' | 'ENLACE';

  @ApiPropertyOptional({ type: String, description: 'Contenido Markdown de la version 1 (obligatorio si el tipo es TEXTO).', maxLength: 200000 })
  @IsOptional()
  @IsString()
  @MaxLength(200000, { message: 'El contenido supera el limite de 200.000 caracteres.' })
  content?: string;

  @ApiPropertyOptional({ type: String, description: 'URL http o https (obligatoria si el tipo es ENLACE).', maxLength: 2000 })
  @IsOptional()
  @Transform(trim)
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { message: 'Indica un enlace válido que empiece por http:// o https://.' })
  @MaxLength(2000)
  linkUrl?: string;
}
