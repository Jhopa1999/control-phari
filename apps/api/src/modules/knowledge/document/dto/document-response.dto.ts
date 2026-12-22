import { ApiProperty } from '@nestjs/swagger';

/**
 * Resumen de la version vigente embebido en el documento (design §3.4). SIN
 * contenido: el contenido grande solo viaja por los endpoints /content.
 */
export class DocumentCurrentVersionDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: Number, description: 'Numero de version correlativo.' })
  versionNumber!: number;

  @ApiProperty({ enum: ['TEXTO', 'ARCHIVO', 'ENLACE'], description: 'Tipo de la versión vigente.' })
  kind!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Nombre del archivo (kind ARCHIVO).' })
  fileName!: string | null;

  @ApiProperty({ type: Number, nullable: true, description: 'Tamaño del archivo en bytes (kind ARCHIVO).' })
  sizeBytes!: number | null;

  @ApiProperty({ type: String, nullable: true, description: 'URL externa (kind ENLACE).' })
  linkUrl!: string | null;

  @ApiProperty({ type: String, format: 'uuid', description: 'Autor de la version.' })
  authorUserId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

/**
 * Contrato HTTP de un documento (design §3.4). Metadatos + resumen de la
 * version vigente (`currentVersion`); nunca incluye el contenido.
 */
export class DocumentResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: String,
    example: 'DOC-0012',
    description: 'ID visible del documento (solo lectura, asignado por el sistema, nunca se reutiliza).',
  })
  code!: string;

  @ApiProperty({ type: String, format: 'uuid', description: 'Activo del documento.' })
  assetId!: string;

  @ApiProperty({ type: String, description: 'Nombre del activo del documento.' })
  assetName!: string;
  @ApiProperty({ type: String, example: 'ACT-0007', description: 'ID visible del activo del documento.' })
  assetCode!: string;

  @ApiProperty({ type: String, description: 'Titulo.' })
  title!: string;

  @ApiProperty({ type: String, nullable: true, description: 'Categoria (maestra DOC_CATEGORY).' })
  categoryCode!: string | null;

  @ApiProperty({ type: String, description: 'Estado (DocStatus).' })
  status!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Proyecto (solicitud) vinculado, p. ej. documentación de cierre.' })
  requestId!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'PRY-0012',
    description: 'ID visible del proyecto (solicitud) vinculado (null si no tiene o fue eliminado).',
  })
  requestCode!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Título del proyecto (solicitud) vinculado (null si no tiene o fue eliminado).',
  })
  requestTitle!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'Documento requerido para el cierre que cubre (BL-099).' })
  requirementId!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Envío a aprobación.' })
  submittedAt!: Date | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  submittedByUserId!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Última aprobación o rechazo.' })
  reviewedAt!: Date | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  reviewedByUserId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Motivo del rechazo u observación de la aprobación.' })
  reviewReason!: string | null;

  @ApiProperty({
    type: DocumentCurrentVersionDto,
    nullable: true,
    description: 'Resumen de la version vigente (sin contenido).',
  })
  currentVersion!: DocumentCurrentVersionDto | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}
