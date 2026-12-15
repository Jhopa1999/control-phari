import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AccessTokenService } from './access-token.service';
import { CurrentActor } from './current-actor.decorator';
import { CurrentActor as CurrentActorType } from './current-actor';
import { CurrentUserGuard } from './current-user.guard';
import { DenyAccessToken } from './deny-access-token.decorator';
import {
  AccessTokenResponseDto,
  CreateAccessTokenDto,
  CreatedAccessTokenResponseDto,
} from './dto/access-token.dto';
import { CSRF_HEADER } from './session-cookie';

const CSRF_DESCRIPTION = 'Obligatoria (valor 1) cuando la petición llega por la cookie de sesión.';

/**
 * Tokens de acceso personales de la persona autenticada. Un token de acceso no
 * puede gestionar tokens (`@DenyAccessToken` a nivel de clase): solo la sesión.
 */
@ApiTags('access-tokens')
@Controller('me/access-tokens')
@UseGuards(CurrentUserGuard)
@DenyAccessToken()
export class AccessTokenController {
  constructor(private readonly accessTokenService: AccessTokenService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista los tokens de acceso de la persona autenticada (activos primero). Nunca incluye el valor.',
  })
  @ApiResponse({ status: 200, description: 'Tokens propios.', type: [AccessTokenResponseDto] })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  @ApiResponse({ status: 403, description: 'No disponible con un token de acceso.' })
  list(@CurrentActor() actor: CurrentActorType): Promise<AccessTokenResponseDto[]> {
    return this.accessTokenService.listMine(actor);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Crea un token de acceso personal (30, 90, 180 o 365 días, hasta el tope vigente). El valor se devuelve solo en esta respuesta.',
  })
  @ApiHeader({ name: CSRF_HEADER, required: false, description: CSRF_DESCRIPTION })
  @ApiBody({ type: CreateAccessTokenDto })
  @ApiResponse({ status: 201, description: 'Token creado, con su valor.', type: CreatedAccessTokenResponseDto })
  @ApiResponse({ status: 400, description: 'Nombre vacío o duración no permitida o mayor que el tope.' })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  @ApiResponse({ status: 403, description: 'Falta la cabecera CSRF o no disponible con un token de acceso.' })
  @ApiResponse({ status: 409, description: 'Ya tiene el máximo de tokens activos.' })
  create(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: CreateAccessTokenDto,
  ): Promise<CreatedAccessTokenResponseDto> {
    return this.accessTokenService.create(actor, dto);
  }

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoca un token propio. Un token ajeno responde 404.' })
  @ApiHeader({ name: CSRF_HEADER, required: false, description: CSRF_DESCRIPTION })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Token revocado.', type: AccessTokenResponseDto })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  @ApiResponse({ status: 403, description: 'Falta la cabecera CSRF o no disponible con un token de acceso.' })
  @ApiResponse({ status: 404, description: 'Token no encontrado.' })
  revoke(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AccessTokenResponseDto> {
    return this.accessTokenService.revoke(actor, id, false);
  }
}
