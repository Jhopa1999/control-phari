import { ApiProperty } from '@nestjs/swagger';

/**
 * Contrato HTTP de una version de documento para el historial (design §3.4).
 * SIN contenido: el contenido Markdown se obtiene por /content y el archivo por
 * /download. Append-only (solo createdAt).
 */
export class DocumentVersionResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, format: 'uuid', description: 'Documento al que pertenece.' })
  documentId!: string;

  @ApiProperty({ type: Number, description: 'Numero de version correlativo.' })
  versionNumber!: number;

  @ApiProperty({ enum: ['TEXTO', 'ARCHIVO', 'ENLACE'], description: 'Tipo de la versión.' })
  kind!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Nombre del archivo (kind ARCHIVO).' })
  fileName!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Tipo MIME del archivo (kind ARCHIVO).' })
  contentType!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Tamaño del archivo en bytes (kind ARCHIVO).' })
  sizeBytes!: number | null;

  @ApiProperty({ type: String, nullable: true, description: 'URL externa (kind ENLACE).' })
  linkUrl!: string | null;

  @ApiProperty({ type: String, format: 'uuid', description: 'Autor de la version.' })
  authorUserId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

/** URL prefirmada de corta vida para descargar el archivo de una versión. */
export class DocumentFileDownloadDto {
  @ApiProperty({ type: String, description: 'URL temporal de descarga.' })
  url!: string;

  @ApiProperty({ type: Number, description: 'Segundos de vigencia de la URL.' })
  expiresInSeconds!: number;

  @ApiProperty({ type: String, description: 'Nombre original del archivo.' })
  fileName!: string;
}
