import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/** Correo normalizado: sin espacios y en minúsculas. */
export const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
export const REQUESTER_EMAIL_MESSAGE = 'Indica un correo válido del solicitante.';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Entrada para crear un solicitante: el area es obligatoria (SOL-02). */
export class CreateRequesterDto {
  @ApiProperty({ type: String, description: 'Nombre del solicitante.', maxLength: 255 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    type: String,
    format: 'email',
    maxLength: 254,
    description: 'Correo del solicitante (obligatorio). Se guarda en minúsculas y sin espacios.',
  })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: REQUESTER_EMAIL_MESSAGE })
  @MaxLength(254, { message: REQUESTER_EMAIL_MESSAGE })
  email!: string;

  @ApiProperty({ type: String, format: 'uuid', description: 'Area del maestro de areas.' })
  @IsUUID()
  areaId!: string;
}
