import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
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
  AccessTokenSettingsDto,
  ListAccessTokensDto,
  PaginatedAccessTokensResponseDto,
} from './dto/access-token.dto';
import { RoleCode } from './role-code';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { CSRF_HEADER } from './session-cookie';

const CSRF_DESCRIPTION = 'Obligatoria (valor 1) cuando la petición llega por la cookie de sesión.';

/** Administración de los tokens de acceso de todas las personas (solo ADMIN). */
@ApiTags('access-tokens')
@Controller('admin/access-tokens')
@UseGuards(CurrentUserGuard, RolesGuard)
@Roles(RoleCode.ADMIN)
@DenyAccessToken()
export class AdminAccessTokenController {
  constructor(private readonly accessTokenService: AccessTokenService) {}

  // Las rutas `settings` van antes de `:id`.
  @Get('settings')
  @ApiOperation({ summary: 'Devuelve el tope de duración de los tokens de acceso, en días (solo ADMIN).' })
  @ApiResponse({ status: 200, description: 'Ajustes vigentes.', type: AccessTokenSettingsDto })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  getSettings(): Promise<AccessTokenSettingsDto> {
    return this.accessTokenService.getSettings();
  }

  @Put('settings')
  @ApiOperation({
    summary: 'Cambia el tope de duración de los tokens de acceso (30 a 365 días). No afecta a los tokens ya creados (solo ADMIN).',
  })
  @ApiHeader({ name: CSRF_HEADER, required: false, description: CSRF_DESCRIPTION })
  @ApiBody({ type: AccessTokenSettingsDto })
  @ApiResponse({ status: 200, description: 'Ajustes actualizados.', type: AccessTokenSettingsDto })
  @ApiResponse({ status: 400, description: 'El tope debe ser un entero entre 30 y 365.' })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente o falta la cabecera CSRF.' })
  updateSettings(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: AccessTokenSettingsDto,
  ): Promise<AccessTokenSettingsDto> {
    return this.accessTokenService.updateMaxDays(actor, dto.maxDays);
  }

  @Get()
  @ApiOperation({ summary: 'Lista los tokens de acceso de todas las personas, con filtros y paginación (solo ADMIN).' })
  @ApiResponse({ status: 200, description: 'Página de tokens.', type: PaginatedAccessTokensResponseDto })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  list(@Query() filters: ListAccessTokensDto): Promise<PaginatedAccessTokensResponseDto> {
    return this.accessTokenService.listAll(filters);
  }

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoca el token de acceso de cualquier persona (solo ADMIN).' })
  @ApiHeader({ name: CSRF_HEADER, required: false, description: CSRF_DESCRIPTION })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Token revocado.', type: AccessTokenResponseDto })
  @ApiResponse({ status: 401, description: 'No hay un usuario actual válido.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente o falta la cabecera CSRF.' })
  @ApiResponse({ status: 404, description: 'Token no encontrado.' })
  revoke(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AccessTokenResponseDto> {
    return this.accessTokenService.revoke(actor, id, true);
  }
}
