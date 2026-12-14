import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** Entrada para enviar el acta por correo. Sin listas, va a los destinatarios marcados por defecto. */
export class SendMinutesDto {
  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description:
      'Personas de GIBO a las que se envía (deben ser candidatas: participantes, responsable o quien envía). Si se omite, se envía a todas las marcadas por defecto.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  recipientUserIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Correos externos escritos a mano, solo para este envío (no se guardan).',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @MaxLength(254, { each: true })
  externalEmails?: string[];
}

export class MinutesMailRecipientDto {
  @ApiProperty({ type: String, format: 'uuid' })
  userId!: string;
  @ApiProperty({ type: String })
  name!: string;
  @ApiProperty({ type: String, description: 'Correo (el identificador de la persona).' })
  email!: string;
  @ApiProperty({
    type: [String],
    enum: ['PARTICIPANTE', 'RESPONSABLE', 'REMITENTE'],
    description: 'Por qué es candidata.',
  })
  roles!: string[];
}

export class MinutesMailSkippedDto {
  @ApiProperty({ type: String })
  name!: string;
  @ApiProperty({ type: String, description: 'Motivo por el que se omite.' })
  reason!: string;
}

/** Estado y vista previa del envío del acta por correo. */
export class MinutesMailPreviewDto {
  @ApiProperty({ type: Boolean, description: 'El correo está configurado (SMTP). Si no, el envío está desactivado.' })
  enabled!: boolean;
  @ApiProperty({ type: String, description: 'Asunto que llevará el correo.' })
  subject!: string;
  @ApiProperty({ type: [MinutesMailRecipientDto], description: 'Destinatarios marcados por defecto.' })
  recipients!: MinutesMailRecipientDto[];
  @ApiProperty({ type: [MinutesMailSkippedDto], description: 'Personas omitidas y por qué.' })
  skipped!: MinutesMailSkippedDto[];
  @ApiProperty({ type: Number, description: 'Máximo de destinatarios por envío.' })
  maxRecipients!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Último envío del acta.' })
  lastSentAt!: Date | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Personas a las que llegó el último envío.' })
  lastSentCount!: number | null;
}

export class MinutesMailFailedDto {
  @ApiProperty({ type: String })
  email!: string;
  @ApiProperty({ type: String, description: 'Motivo, sin detalles del servidor de correo.' })
  reason!: string;
}

/** Resultado del envío del acta. */
export class SendMinutesResultDto {
  @ApiProperty({ type: Number, description: 'Correos enviados.' })
  sent!: number;
  @ApiProperty({ type: [MinutesMailFailedDto], description: 'Destinatarios a los que no se pudo enviar.' })
  failed!: MinutesMailFailedDto[];
  @ApiProperty({ type: [MinutesMailSkippedDto], description: 'Personas omitidas y por qué.' })
  skipped!: MinutesMailSkippedDto[];
  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Fecha del envío; null si no se envió ninguno.' })
  sentAt!: Date | null;
}
