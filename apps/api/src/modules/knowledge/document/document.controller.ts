import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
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
import { HeaderResponse, setPaginationHeaders } from '../../../common/pagination/pagination';
import { PAGINATION_RESPONSE_HEADERS } from '../../../common/pagination/pagination-openapi';
import { DocumentService } from './document.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { CreateDocumentVersionDto } from './dto/create-document-version.dto';
import { ListDocumentsDto } from './dto/list-documents.dto';
import { ChangeDocumentStatusDto } from './dto/change-document-status.dto';
import { ReviewDocumentDto } from './dto/review-document.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import {
  DocumentFileDownloadDto,
  DocumentVersionResponseDto,
} from './dto/document-version-response.dto';
import { UploadDocumentDto, UploadDocumentVersionDto } from './dto/upload-document.dto';
import type { UploadedEvidenceFile } from '../../storage/evidence-file';
import { DocumentContentResponseDto } from './dto/document-content-response.dto';
import { CurrentActor } from '../../auth/current-actor.decorator';
import { CurrentActor as CurrentActorType } from '../../auth/current-actor';
import { CurrentUserGuard } from '../../auth/current-user.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { RoleCode } from '../../auth/role-code';

/** Tope duro de la capa HTTP para archivos de documentos; el servicio aplica el parámetro CIERRE_PARAM (ARCHIVO_MAX_MB, hasta 100). */
const DOCUMENT_FILE_HARD_MAX_BYTES = 100 * 1024 * 1024;

/**
 * API REST de documentos (design §3.3). Documentos y versiones heredan el
 * alcance del activo (404 fuera); la autoridad por rol (403) y la maquina de
 * estado (400) se aplican en el service. Editar contenido = crear una nueva
 * version (AC-020). Rutas estaticas preceden a las parametricas.
 */
@ApiTags('documents')
@Controller('documents')
@UseGuards(CurrentUserGuard, RolesGuard)
@Roles(RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO, RoleCode.INTEGRANTE)
export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista documentos en alcance (sin contenido) con filtros opcionales, búsqueda q en el título, orden sort/dir y paginación page/pageSize (take queda como alias obsoleto). Sin page, pageSize ni take devuelve el listado completo con un tope de 1000 filas. Cada fila trae el nombre del activo y el código y título del proyecto. La respuesta es siempre un arreglo; el total tras filtros llega en la cabecera X-Total-Count.',
  })
  @ApiResponse({
    status: 200,
    description: 'Documentos (la página pedida o hasta 1000 filas).',
    type: [DocumentResponseDto],
    headers: PAGINATION_RESPONSE_HEADERS,
  })
  @ApiResponse({ status: 400, description: 'Filtros, orden o paginación inválidos.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  async list(
    @CurrentActor() actor: CurrentActorType,
    @Query() filters: ListDocumentsDto,
    @Res({ passthrough: true }) res: HeaderResponse,
  ): Promise<DocumentResponseDto[]> {
    const result = await this.documentService.list(actor, filters);
    setPaginationHeaders(res, result);
    return result.rows;
  }

  @Get('pending-approval')
  @Roles(RoleCode.JEFE_AREA, RoleCode.LIDER_PROCESO)
  @ApiOperation({ summary: 'Documentos pendientes de aprobación dentro del alcance.' })
  @ApiResponse({ status: 200, description: 'Documentos pendientes.', type: [DocumentResponseDto] })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  pendingApproval(@CurrentActor() actor: CurrentActorType) {
    return this.documentService.pendingApproval(actor);
  }

  @Post()
  @ApiOperation({
    summary:
      'Crea un documento + version 1 (contenido Markdown, o un enlace externo con kind ENLACE; con requirementId cubre un documento requerido para el cierre). Lo cargan el jefe y el líder de cualquier proceso autorizado del activo (dueño o visibilidad); el integrante autorizado solo en un activo en Borrador.',
  })
  @ApiBody({ type: CreateDocumentDto })
  @ApiResponse({ status: 201, description: 'Documento creado.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos o categoría que no existe o está inactiva en la maestra DOC_CATEGORY.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Activo fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'Conflicto de concurrencia.' })
  create(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: CreateDocumentDto,
  ) {
    return this.documentService.createDocument(actor, dto);
  }

  @Post('upload')
  @ApiOperation({
    summary:
      'Crea un documento de un proyecto con un archivo como versión 1 (multipart). Con requirementId cubre un documento requerido para el cierre. Mismos permisos que POST /documents. Tipos y tamaño según la maestra CIERRE_PARAM.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadDocumentDto })
  @ApiResponse({ status: 201, description: 'Documento creado.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Archivo vacío, muy grande o de tipo no permitido; o el requisito no aplica al proyecto.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Activo o proyecto fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'Proyecto cerrado o ya hay un documento activo para el requisito.' })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: DOCUMENT_FILE_HARD_MAX_BYTES, files: 1 } }),
  )
  upload(
    @CurrentActor() actor: CurrentActorType,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: UploadedEvidenceFile | undefined,
  ) {
    return this.documentService.uploadDocument(actor, dto, file);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Metadatos del documento + version vigente (sin contenido).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Documento.', type: DocumentResponseDto })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  get(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documentService.get(actor, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita metadatos del documento (título/categoría; no estado ni contenido).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateDocumentDto })
  @ApiResponse({ status: 200, description: 'Documento actualizado.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos o categoría que no existe o está inactiva en la maestra DOC_CATEGORY.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  update(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDocumentDto,
  ) {
    return this.documentService.updateDocument(actor, id, dto);
  }

  @Post(':id/versions')
  @ApiOperation({
    summary: 'Editar contenido = crear una nueva versión (AC-020), de texto Markdown o de enlace. Un documento Vigente vuelve a Borrador y necesita aprobación.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: CreateDocumentVersionDto })
  @ApiResponse({ status: 201, description: 'Version creada.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Datos invalidos.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'Conflicto de concurrencia.' })
  createVersion(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateDocumentVersionDto,
  ) {
    return this.documentService.createVersion(actor, id, dto);
  }

  @Post(':id/versions/upload')
  @ApiOperation({
    summary:
      'Nueva versión de un documento de proyecto como archivo (multipart). Un documento Vigente vuelve a Borrador y necesita aprobación.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadDocumentVersionDto })
  @ApiResponse({ status: 201, description: 'Versión creada.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Archivo vacío, muy grande o de tipo no permitido.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'Proyecto cerrado o conflicto de concurrencia.' })
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: DOCUMENT_FILE_HARD_MAX_BYTES, files: 1 } }),
  )
  uploadVersion(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedEvidenceFile | undefined,
  ) {
    return this.documentService.uploadVersion(actor, id, file);
  }

  @Get(':id/versions')
  @ApiOperation({ summary: 'Historial de versiones (sin contenido).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Versiones.', type: [DocumentVersionResponseDto] })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  listVersions(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documentService.listVersions(actor, id);
  }

  @Get(':id/versions/:versionId/content')
  @ApiOperation({ summary: 'Contenido Markdown de una version de texto (preview/descarga); 400 si la versión es un archivo o un enlace.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'versionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Contenido de la version.', type: DocumentContentResponseDto })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento o version fuera de alcance.' })
  getVersionContent(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ) {
    return this.documentService.getVersionContent(actor, id, versionId);
  }

  @Get(':id/versions/:versionId/download')
  @ApiOperation({ summary: 'URL temporal de descarga del archivo de una versión (kind ARCHIVO), con el alcance de quien la pide.' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'versionId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'URL prefirmada.', type: DocumentFileDownloadDto })
  @ApiResponse({ status: 400, description: 'La versión no es un archivo.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento o versión fuera de alcance.' })
  downloadVersion(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ) {
    return this.documentService.downloadVersion(actor, id, versionId);
  }

  @Get(':id/content')
  @ApiOperation({ summary: 'Contenido Markdown de la version vigente (atajo).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Contenido vigente.', type: DocumentContentResponseDto })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance o sin contenido.' })
  getCurrentContent(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documentService.getCurrentContent(actor, id);
  }

  @Post(':id/submit-approval')
  @HttpCode(200)
  @ApiOperation({ summary: 'Envía el documento a aprobación (líder/jefe).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Documento pendiente de aprobación.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Transición no permitida.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  @ApiResponse({ status: 409, description: 'El proyecto está cerrado.' })
  submitForApproval(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.documentService.submitForApproval(actor, id);
  }

  @Post(':id/review')
  @HttpCode(200)
  @Roles(RoleCode.JEFE_AREA)
  @ApiOperation({ summary: 'Aprueba o rechaza un documento pendiente (solo JEFE_AREA).' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: ReviewDocumentDto })
  @ApiResponse({ status: 200, description: 'Documento revisado.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Transición no permitida o falta el motivo del rechazo.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente.' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  review(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewDocumentDto,
  ) {
    return this.documentService.review(actor, id, dto);
  }

  @Post(':id/status')
  @ApiOperation({
    summary: 'Cambia el estado del documento (transición válida; líder/jefe). Publicar directo (a Vigente) es solo del jefe.',
    description:
      'Un documento queda Vigente por aprobación (POST /documents/:id/review, jefe) o por publicación directa del jefe de área; el líder lo envía a aprobación. Reactivar un archivado a Vigente también es solo del jefe. Versionar un documento Vigente lo devuelve a Borrador.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: ChangeDocumentStatusDto })
  @ApiResponse({ status: 200, description: 'Estado actualizado.', type: DocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Transicion no permitida.' })
  @ApiResponse({ status: 403, description: 'Rol insuficiente; un líder no publica directo (solo el jefe de área).' })
  @ApiResponse({ status: 404, description: 'Documento fuera de alcance.' })
  changeStatus(
    @CurrentActor() actor: CurrentActorType,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeDocumentStatusDto,
  ) {
    return this.documentService.changeStatus(actor, id, dto);
  }
}
