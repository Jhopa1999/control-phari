import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { DOCUMENT_CREATE_KINDS } from './create-document.dto';

/**
 * Entrada para crear una nueva version de documento = editar contenido
 * (design §2.4/§3.4, AC-020). TEXTO (por defecto) exige `content` no vacío con
 * tope de 200.000; ENLACE exige `linkUrl`. Los archivos se suben con
 * POST /documents/:id/versions/upload. Crear una version NO mueve el estado del
 * documento (D6).
 */
export class CreateDocumentVersionDto {
  @ApiPropertyOptional({
    enum: DOCUMENT_CREATE_KINDS,
    description: 'TEXTO (Markdown, por defecto) o ENLACE (URL externa).',
  })
  @IsOptional()
  @IsIn(DOCUMENT_CREATE_KINDS, { message: 'El tipo debe ser TEXTO o ENLACE.' })
  kind?: 'TEXTO' | 'ENLACE';

  @ApiPropertyOptional({ type: String, description: 'Contenido Markdown de la nueva version (obligatorio si el tipo es TEXTO).', maxLength: 200000 })
  @IsOptional()
  @IsString()
  @MaxLength(200000, { message: 'El contenido supera el limite de 200.000 caracteres.' })
  content?: string;

  @ApiPropertyOptional({ type: String, description: 'URL http o https (obligatoria si el tipo es ENLACE).', maxLength: 2000 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { message: 'Indica un enlace válido que empiece por http:// o https://.' })
  @MaxLength(2000)
  linkUrl?: string;
}
