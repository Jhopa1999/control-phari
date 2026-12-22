import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentActor } from '../auth/current-actor.decorator';
import { CurrentActor as CurrentActorType } from '../auth/current-actor';
import { CurrentUserGuard } from '../auth/current-user.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { RoleCode } from '../auth/role-code';
import type { UploadedEvidenceFile } from '../storage/evidence-file';
import { ClosureRequirementsAdminService } from './closure-requirements-admin.service';
import {
  ClosureFileDownloadDto,
  ClosureRequirementDto,
  CreateClosureRequirementDto,
  ListClosureRequirementsDto,
  SetClosureRequirementExclusionsDto,
  UpdateClosureRequirementDto,
} from './dto/closure-requirement.dto';

/** Tope del archivo guía en la capa HTTP (el servicio aplica el parámetro). */
const GUIDE_MAX_BYTES = 10 * 1024 * 1024;

/**
 * Documentos requeridos para el cierre (BL-099). Los tres roles de área leen lo
 * que se pide; definirlo (crear, editar, ordenar, activar, excluir y adjuntar la
 * guía) es solo del jefe de área: líder, integrante y ADMIN reciben 403.
 */
@ApiTags('closure')
@Controller('closure/requirements')
@UseGuards(CurrentUserGuard, RolesGuard)
@Roles(RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE)
export class ClosureRequirementsController {
  constructor(private readonly requirements: ClosureRequirementsAdminService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista los documentos requeridos para el cierre (base y por proceso) con sus exclusiones. Filtros: scope, processId, active.',
  })
  @ApiResponse({ status: 200, type: [ClosureRequirementDto] })
  @ApiResponse({ status: 400, description: 'Filtros inválidos.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  list(@Query() filters: ListClosureRequirementsDto) {
    return this.requirements.list(filters);
  }

  @Post()
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({ summary: 'Crea un documento requerido para el cierre (solo JEFE_AREA).' })
  @ApiBody({ type: CreateClosureRequirementDto })
  @ApiResponse({ status: 201, type: ClosureRequirementDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos o proceso inexistente o inactivo.' })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  @ApiResponse({ status: 409, description: 'Ya existe un documento con ese nombre en ese alcance.' })
  create(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: CreateClosureRequirementDto,
  ) {
    return this.requirements.create(actor, dto);
  }

  @Patch(':id')
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({
    summary:
      'Edita, ordena, activa o desactiva un documento requerido (solo JEFE_AREA). No se borra: se desactiva con active = false.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateClosureRequirementDto })
  @ApiResponse({ status: 200, type: ClosureRequirementDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos.' })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  @ApiResponse({ status: 404, description: 'No existe.' })
  @ApiResponse({ status: 409, description: 'Nombre duplicado en ese alcance.' })
  update(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClosureRequirementDto,
  ) {
    return this.requirements.update(actor, id, dto);
  }

  @Put(':id/exclusions')
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({
    summary:
      'Define los procesos donde un documento BASE no se exige (reemplaza el conjunto; solo JEFE_AREA). Un base solo deja de exigirse a un proyecto si está excluido en todos sus procesos.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: SetClosureRequirementExclusionsDto })
  @ApiResponse({ status: 200, type: ClosureRequirementDto })
  @ApiResponse({ status: 400, description: 'El documento no es base o algún proceso no existe.' })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  @ApiResponse({ status: 404, description: 'No existe.' })
  setExclusions(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetClosureRequirementExclusionsDto,
  ) {
    return this.requirements.setExclusions(actor, id, dto);
  }

  @Post(':id/guide')
  @Roles(RoleCode.JEFE_AREA)
  @HttpCode(200)
  @ApiOperation({ summary: 'Adjunta o reemplaza el archivo guía o plantilla de un documento requerido (multipart, solo JEFE_AREA).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({ status: 200, type: ClosureRequirementDto })
  @ApiResponse({ status: 400, description: 'Archivo vacío, muy grande o de tipo no permitido.' })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  @ApiResponse({ status: 404, description: 'No existe.' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: GUIDE_MAX_BYTES, files: 1 } }))
  uploadGuide(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedEvidenceFile | undefined,
  ) {
    return this.requirements.uploadGuide(actor, id, file);
  }

  @Delete(':id/guide')
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({ summary: 'Quita el archivo guía de un documento requerido (solo JEFE_AREA).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ClosureRequirementDto })
  @ApiResponse({ status: 403, description: 'Solo el jefe de área.' })
  @ApiResponse({ status: 404, description: 'No existe.' })
  removeGuide(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.requirements.removeGuide(actor, id);
  }

  @Get(':id/guide')
  @ApiOperation({ summary: 'URL temporal para descargar el archivo guía de un documento requerido.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ClosureFileDownloadDto })
  @ApiResponse({ status: 404, description: 'No existe o no tiene guía.' })
  downloadGuide(@Param('id', ParseUUIDPipe) id: string) {
    return this.requirements.downloadGuide(id);
  }
}
