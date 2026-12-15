import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ACCESS_TOKEN_DURATIONS,
  ACCESS_TOKEN_MAX_DAYS_MAX,
  ACCESS_TOKEN_MAX_DAYS_MIN,
  ACCESS_TOKEN_NAME_MAX,
} from '../access-token.util';

export const ACCESS_TOKEN_STATUSES = ['ACTIVE', 'EXPIRING', 'EXPIRED', 'REVOKED'] as const;
export type AccessTokenStatusValue = (typeof ACCESS_TOKEN_STATUSES)[number];

/** Estados filtrables en el listado de administración (ACTIVE incluye EXPIRING). */
export const ACCESS_TOKEN_FILTER_STATUSES = ['ACTIVE', 'EXPIRED', 'REVOKED'] as const;

/** Cuerpo de POST /me/access-tokens. */
export class CreateAccessTokenDto {
  @ApiProperty({
    type: String,
    description: 'Nombre para reconocer el token (por ejemplo, «MCP de mi portátil»).',
    maxLength: ACCESS_TOKEN_NAME_MAX,
  })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(ACCESS_TOKEN_NAME_MAX)
  name!: string;

  @ApiProperty({
    type: Number,
    enum: [...ACCESS_TOKEN_DURATIONS],
    description:
      'Duración en días: 30, 90, 180 o 365. No puede superar el tope vigente (GET /admin/access-tokens/settings).',
  })
  @IsInt()
  @IsIn([...ACCESS_TOKEN_DURATIONS])
  durationDays!: number;
}

/** Un token de acceso personal. Nunca incluye el valor ni el hash. */
export class AccessTokenResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String, description: 'Nombre dado por la persona.' })
  name!: string;

  @ApiProperty({
    type: String,
    enum: [...ACCESS_TOKEN_STATUSES],
    description: 'ACTIVE, EXPIRING (activo y vence en 7 días o menos), EXPIRED o REVOKED.',
  })
  status!: AccessTokenStatusValue;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  expiresAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Último uso; null si nunca se usó.' })
  lastUsedAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true, description: 'Fecha de revocación; null si no está revocado.' })
  revokedAt!: Date | null;
}

/** Respuesta de la creación: es la única vez que se devuelve el valor del token. */
export class CreatedAccessTokenResponseDto extends AccessTokenResponseDto {
  @ApiProperty({
    type: String,
    description: 'Valor del token (empieza por cphpat_). Se muestra solo en esta respuesta; no se puede recuperar después.',
  })
  token!: string;
}

/** Token de acceso con los datos de su dueño, para administración. */
export class AdminAccessTokenResponseDto extends AccessTokenResponseDto {
  @ApiProperty({ type: String, format: 'uuid' })
  ownerUserId!: string;

  @ApiProperty({ type: String, description: 'Nombre de la persona dueña.' })
  ownerName!: string;

  @ApiProperty({ type: String, description: 'Identificador (correo) de la persona dueña.' })
  ownerIdentifier!: string;
}

/** Filtros y paginación de GET /admin/access-tokens. */
export class ListAccessTokensDto {
  @ApiPropertyOptional({ type: String, description: 'Texto a buscar en el nombre del token o en el nombre o identificador del dueño.', maxLength: 100 })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({
    type: String,
    enum: [...ACCESS_TOKEN_FILTER_STATUSES],
    description: 'ACTIVE incluye los que vencen pronto (EXPIRING).',
  })
  @IsOptional()
  @IsIn([...ACCESS_TOKEN_FILTER_STATUSES])
  status?: (typeof ACCESS_TOKEN_FILTER_STATUSES)[number];

  @ApiPropertyOptional({ type: Number, minimum: 1, default: 1, description: 'Página (1-based).' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 100, default: 25, description: 'Tamaño de página.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

/** Página de tokens para administración. */
export class PaginatedAccessTokensResponseDto {
  @ApiProperty({ type: [AdminAccessTokenResponseDto] })
  data!: AdminAccessTokenResponseDto[];

  @ApiProperty({ type: Number, example: 1 })
  page!: number;

  @ApiProperty({ type: Number, example: 25 })
  pageSize!: number;

  @ApiProperty({ type: Number, description: 'Total de tokens para el filtro vigente.' })
  total!: number;

  @ApiProperty({ type: Boolean })
  hasMore!: boolean;
}

/** Cuerpo y respuesta de /admin/access-tokens/settings. */
export class AccessTokenSettingsDto {
  @ApiProperty({
    type: Number,
    minimum: ACCESS_TOKEN_MAX_DAYS_MIN,
    maximum: ACCESS_TOKEN_MAX_DAYS_MAX,
    description: 'Duración máxima, en días, que se puede elegir al crear un token. Bajarla no afecta a los tokens ya creados.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(ACCESS_TOKEN_MAX_DAYS_MIN)
  @Max(ACCESS_TOKEN_MAX_DAYS_MAX)
  maxDays!: number;
}
