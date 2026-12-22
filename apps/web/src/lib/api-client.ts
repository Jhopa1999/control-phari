import { createApiClient } from '@plantilla-portales/api-client';
import type { components, paths } from '@plantilla-portales/api-client';
import { getAuthMode } from './auth-mode';
import {
  PASSWORD_CHANGE_REQUIRED_EVENT,
  isPasswordChangeRequiredBody,
} from './password-gate';
/**
 * Tipos del dominio derivados del contrato OpenAPI generado.
 * No se declaran interfaces manuales: la fuente es packages/api-client.
 */
export type CatalogItem = components['schemas']['CatalogItemResponseDto'];
export type CreateCatalogItem = components['schemas']['CreateCatalogItemDto'];
export type UpdateCatalogItem = components['schemas']['UpdateCatalogItemDto'];
export type MyPermissions = components['schemas']['MyPermissionsResponseDto'];
export type MyGrant = components['schemas']['MyGrantDto'];
export type DevActor = components['schemas']['DevActorResponseDto'];
export type Process = components['schemas']['ProcessResponseDto'];
export type CreateProcess = components['schemas']['CreateProcessDto'];
export type UpdateProcess = components['schemas']['UpdateProcessDto'];
export type Area = components['schemas']['AreaResponseDto'];
export type CreateArea = components['schemas']['CreateAreaDto'];
export type UpdateArea = components['schemas']['UpdateAreaDto'];
export type Requester = components['schemas']['RequesterResponseDto'];
export type CreateRequester = components['schemas']['CreateRequesterDto'];
export type UpdateRequester = components['schemas']['UpdateRequesterDto'];
export type AppNotification = components['schemas']['NotificationDto'];
export type NotificationList = components['schemas']['NotificationListDto'];
export type ClosureStatus = components['schemas']['ClosureStatusDto'];
export type ClosureRecord = components['schemas']['ClosureRecordDto'];
export type PendingClosure = components['schemas']['PendingClosureDto'];
export type ClosureRequirement = components['schemas']['ClosureRequirementDto'];
export type CreateClosureRequirement = components['schemas']['CreateClosureRequirementDto'];
export type UpdateClosureRequirement = components['schemas']['UpdateClosureRequirementDto'];
export type ClosureRequirementItem = components['schemas']['ClosureRequirementItemDto'];
export type ClosureRequirementDocument = components['schemas']['ClosureRequirementDocumentDto'];
export type ClosureRequirementsProgress = components['schemas']['ClosureRequirementsProgressDto'];
export type PendingClosureDocuments = components['schemas']['PendingClosureDocumentsDto'];
export type PendingClosureDocumentsProject = components['schemas']['PendingClosureDocumentsProjectDto'];
export type PendingClosureDocumentItem = components['schemas']['PendingClosureDocumentItemDto'];
export type User = components['schemas']['UserResponseDto'];
export type CreateUser = components['schemas']['CreateUserDto'];
export type UpdateUser = components['schemas']['UpdateUserDto'];
export type Grant = components['schemas']['GrantResponseDto'];
export type CreateGrant = components['schemas']['CreateGrantDto'];
export type AuditEvent = components['schemas']['AuditEventResponseDto'];
/** Pagina de auditoria { data, page, pageSize, total, hasMore } del contrato. */
export type PaginatedAuditEvents =
  components['schemas']['PaginatedAuditEventsResponseDto'];
/** Query de GET /audit-events (objectType, action, page, pageSize) del contrato. */
export type AuditEventsQuery = NonNullable<
  paths['/audit-events']['get']['parameters']['query']
>;
// --- Autenticacion (login JWT): tipos derivados del contrato OpenAPI ---
/** Respuesta de POST /auth/login: { accessToken, expiresIn, user }. */
export type LoginResponse = components['schemas']['LoginResponseDto'];
/** Usuario autenticado devuelto por el login. */
export type AuthUser = components['schemas']['LoginUserDto'];
// --- Fase 2 (flujo de demanda): tipos derivados del contrato OpenAPI ---
export type Request = components['schemas']['RequestResponseDto'];
export type RequestParticipant =
  components['schemas']['RequestParticipantResponseDto'];
export type CreateRequest = components['schemas']['CreateRequestDto'];
export type UpdateRequest = components['schemas']['UpdateRequestDto'];
export type Triage = components['schemas']['TriageResponseDto'];
export type CreateTriage = components['schemas']['CreateTriageDto'];
export type AssociateAsset = components['schemas']['AssociateAssetDto'];
export type AssetRequestHistoryItem =
  components['schemas']['AssetRequestHistoryItemDto'];
export type TriageContext = components['schemas']['TriageContextResponseDto'];
export type EligibleResponsible =
  components['schemas']['EligibleResponsibleDto'];
export type PriorityEvaluation =
  components['schemas']['PriorityEvaluationResponseDto'];
export type CreatePriorityEvaluation =
  components['schemas']['CreatePriorityEvaluationDto'];
export type Approval = components['schemas']['ApprovalResponseDto'];
export type CreateApproval = components['schemas']['CreateApprovalDto'];
export type BatchApprovalResult = components['schemas']['BatchResultDto'];
// --- Fase 3 (plan y ejecucion): tipos derivados del contrato OpenAPI ---
export type Plan = components['schemas']['PlanResponseDto'];
export type CreatePlan = components['schemas']['CreatePlanDto'];
export type UpdatePlan = components['schemas']['UpdatePlanDto'];
export type PlanPhase = components['schemas']['PlanPhaseResponseDto'];
export type CreatePhase = components['schemas']['CreatePhaseDto'];
export type UpdatePhase = components['schemas']['UpdatePhaseDto'];
export type ReorderPhases = components['schemas']['ReorderPhasesDto'];
export type Task = components['schemas']['TaskResponseDto'];
export type ResponsibleCandidate =
  components['schemas']['ResponsibleCandidateDto'];
export type TaskPredecessor = components['schemas']['TaskPredecessorDto'];
export type TaskEvidence = components['schemas']['EvidenceResponseDto'];
export type TaskEvidenceDownload = components['schemas']['EvidenceDownloadDto'];
export type CreateTask = components['schemas']['CreateTaskDto'];
export type UpdateTask = components['schemas']['UpdateTaskDto'];
export type UpdateTaskStatus = components['schemas']['UpdateTaskStatusDto'];
export type AcceptTask = components['schemas']['AcceptTaskDto'];
export type UpdateTaskProgress = components['schemas']['UpdateTaskProgressDto'];
export type TaskHistoryEntry = components['schemas']['TaskHistoryEntryDto'];
export type TaskHistoryChange = components['schemas']['TaskHistoryChangeDto'];
export type TaskDependency =
  components['schemas']['TaskDependencyResponseDto'];
export type AddDependency = components['schemas']['AddDependencyDto'];
export type PlanGuide = components['schemas']['PlanGuideDto'];
export type PlanGuidePending = components['schemas']['PlanGuidePendingDto'];
export type ReturnPlan = components['schemas']['ReturnPlanDto'];
export type PlanParticipants = components['schemas']['PlanParticipantsResponseDto'];
export type PlanParticipantProcess = components['schemas']['PlanParticipantProcessDto'];
export type MyWorkItem = components['schemas']['MyWorkItemDto'];
export type PendingReviewItem = components['schemas']['PendingReviewTaskDto'];
export type PendingReviewList = components['schemas']['PendingReviewListDto'];
export type PlanDocument = components['schemas']['PlanDocumentDto'];
export type ImportPlanResult = components['schemas']['ImportPlanResultDto'];
/** Estado de una tarea (TaskStatus del backend, design 1.3). */
export type TaskStatus = UpdateTaskStatus['status'];
// --- Fase 4 (capacidad y asignaciones): tipos derivados del contrato OpenAPI ---
export type Availability = components['schemas']['AvailabilityResponseDto'];
export type CreateAvailability =
  components['schemas']['CreateAvailabilityDto'];
export type UpdateAvailability =
  components['schemas']['UpdateAvailabilityDto'];
export type Assignment = components['schemas']['AssignmentResponseDto'];
export type CreateAssignment = components['schemas']['CreateAssignmentDto'];
export type UpdateAssignment = components['schemas']['UpdateAssignmentDto'];
export type CapacityPerson = components['schemas']['CapacityPersonDto'];
export type CapacitySummaryRow =
  components['schemas']['CapacitySummaryRowDto'];
// --- Capacidad semanal (BL-087): tipos derivados del contrato OpenAPI ---
export type CapacityParams = components['schemas']['CapacityParamsDto'];
export type CapacityWeekRange = components['schemas']['WeekRangeDto'];
export type CapacityWeekCell = components['schemas']['WeekCellDto'];
export type CapacityWeeklyPerson = components['schemas']['WeeklyPersonDto'];
export type CapacityWeekly = components['schemas']['WeeklyResponseDto'];
export type CapacityWeekDay = components['schemas']['WeekDayDto'];
export type CapacityWeekTask = components['schemas']['WeekTaskDto'];
export type CapacityWeekDetail = components['schemas']['WeeklyDetailResponseDto'];
export type CapacityDataGap = components['schemas']['DataGapDto'];
/** Estado semanal de una celda (la API lo calcula; la web solo lo presenta). */
export type CapacityWeekStatus = NonNullable<CapacityWeekCell['estado']>;
export type WorkScheduleDay = components['schemas']['ScheduleDayResponseDto'];
export type WorkScheduleVersion = components['schemas']['ScheduleVersionDto'];
export type WorkSchedulePerson = components['schemas']['SchedulePersonDto'];
export type WorkSchedules = components['schemas']['SchedulesResponseDto'];
export type UpsertWorkSchedule = components['schemas']['UpsertWorkScheduleDto'];
export type UpsertWorkScheduleDay = components['schemas']['ScheduleDayDto'];
export type CapacityException = components['schemas']['CapacityExceptionDto'];
export type CreateCapacityException =
  components['schemas']['CreateCapacityExceptionDto'];
export type UpdateCapacityException =
  components['schemas']['UpdateCapacityExceptionDto'];
// --- Fase 5 (trabajo y coordinacion): tipos derivados del contrato OpenAPI ---
/** Solicitud o proyecto relacionable con un acta o un compromiso (GET /coordination/requests). */
export type CoordinationRequest = components['schemas']['CoordinationRequestDto'];
export type CoordinationPerson =
  components['schemas']['CoordinationPersonDto'];
export type DailyLog = components['schemas']['DailyLogResponseDto'];
export type DailyLogActivity = components['schemas']['ActivityResponseDto'];
/** Proyectos y tareas imputables en el diario de un proceso y una fecha (GET /worklog/options). */
export type WorklogOptions = components['schemas']['WorklogOptionsResponseDto'];
export type WorklogProjectOption = components['schemas']['WorklogProjectOptionDto'];
export type WorklogTaskOption = components['schemas']['WorklogTaskOptionDto'];
export type WorklogOptionsQuery = NonNullable<
  paths['/worklog/options']['get']['parameters']['query']
>;
/** Pagina de diarios { data, page, pageSize, total, hasMore } del contrato. */
export type PaginatedDailyLogs =
  components['schemas']['PaginatedDailyLogsResponseDto'];
export type DailyLogSummary = components['schemas']['DailyLogSummaryDto'];
/** Filtros de GET /worklog/daily (fechas, persona, proceso, estado, texto, pagina). */
export type DailyLogsQuery = NonNullable<
  paths['/worklog/daily']['get']['parameters']['query']
>;
export type ReturnWorklog = components['schemas']['ReturnWorklogDto'];
/** Filtros de GET /weekly-reports (semana, proceso, autor, estado). */
export type WeeklyReportsQuery = NonNullable<
  paths['/weekly-reports']['get']['parameters']['query']
>;
/** Borrador del semanal (GET /weekly-reports/draft): no se guarda hasta que el autor lo guarda. */
export type WeeklyReportDraft = components['schemas']['WeeklyReportDraftDto'];
export type CreateDailyLog = components['schemas']['CreateDailyLogDto'];
export type UpdateDailyLog = components['schemas']['UpdateDailyLogDto'];
export type CreateActivity = components['schemas']['CreateActivityDto'];
export type UpdateActivity = components['schemas']['UpdateActivityDto'];
/** Clasificacion de una actividad del diario (maestra ACTIVITY_CLASS). */
export type ActivityClass = CreateActivity['classificationCode'];
export type WeeklyReport = components['schemas']['WeeklyReportResponseDto'];
export type WeeklyConsolidation =
  components['schemas']['WeeklyConsolidationDto'];
export type CreateWeeklyReport =
  components['schemas']['CreateWeeklyReportDto'];
export type UpdateWeeklyReport =
  components['schemas']['UpdateWeeklyReportDto'];
// --- Integración Bitácora ↔ Reuniones ↔ Compromisos ↔ Recurrentes ---
/** Sugerencias de tiempo del día de un diario (GET /worklog/daily/:id/suggestions). */
export type DailySuggestions = components['schemas']['DailySuggestionsResponseDto'];
export type Suggestion = components['schemas']['SuggestionDto'];
export type AcceptSuggestionItem = components['schemas']['AcceptSuggestionItemDto'];
export type AcceptSuggestionsResult = components['schemas']['AcceptSuggestionsResultDto'];
export type AcceptSuggestionFailure = components['schemas']['AcceptSuggestionFailureDto'];
/** Origen de una actividad aceptada desde una sugerencia. */
export type ActivitySource = components['schemas']['ActivitySourceDto'];
/** Semáforo de vencimiento de un compromiso (lo calcula la API). */
export type DueStatus = components['schemas']['CommitmentMyWorkItemDto']['dueStatus'];
export type MeetingCommitment = components['schemas']['MeetingCommitmentDto'];
/** «Compromisos abiertos de mis reuniones» (GET /meetings/commitments-open). */
export type MeetingCommitmentsOpen = components['schemas']['MeetingCommitmentsOpenDto'];
export type CommitmentFollowUpItem = components['schemas']['CommitmentFollowUpItemDto'];
export type MeetingCommitmentsOpenQuery = NonNullable<
  paths['/meetings/commitments-open']['get']['parameters']['query']
>;
/** Compromisos del actor en Mi trabajo (GET /commitments/my-work). */
export type CommitmentMyWork = components['schemas']['CommitmentMyWorkDto'];
export type CommitmentMyWorkItem = components['schemas']['CommitmentMyWorkItemDto'];
export type Meeting = components['schemas']['MeetingResponseDto'];
export type MinutesMailPreview = components['schemas']['MinutesMailPreviewDto'];
export type SendMinutes = components['schemas']['SendMinutesDto'];
export type SendMinutesResult = components['schemas']['SendMinutesResultDto'];
export type CreateMeeting = components['schemas']['CreateMeetingDto'];
export type UpdateMeeting = components['schemas']['UpdateMeetingDto'];
/** Ayuda de IA del acta: propuesta (POST /meetings/ai/structure) y disponibilidad. */
export type MeetingAiProposal = components['schemas']['MeetingAiStructureResponseDto'];
export type MeetingAiCommitment = components['schemas']['MeetingAiCommitmentDto'];
export type MeetingAiAvailability = components['schemas']['MeetingAiAvailabilityDto'];
export type Commitment = components['schemas']['CommitmentResponseDto'];
export type CreateCommitment = components['schemas']['CreateCommitmentDto'];
export type UpdateCommitment = components['schemas']['UpdateCommitmentDto'];
/** Cuerpo de una transicion de estado (Commitment). */
export type Transition = components['schemas']['TransitionDto'];
/** Estado destino válido de una transicion (maestra RECORD_STATE). */
export type RecordState = Transition['toState'];
// --- Fase 6 (activos y documentos): tipos derivados del contrato OpenAPI ---
export type Asset = components['schemas']['AssetResponseDto'];
export type CreateAsset = components['schemas']['CreateAssetDto'];
export type UpdateAsset = components['schemas']['UpdateAssetDto'];
export type ChangeAssetStatus =
  components['schemas']['ChangeAssetStatusDto'];
/** Estado destino válido de un activo (AssetStatus). */
export type AssetStatus = ChangeAssetStatus['targetStatus'];
export type Document = components['schemas']['DocumentResponseDto'];
export type CreateDocument = components['schemas']['CreateDocumentDto'];
export type UpdateDocument = components['schemas']['UpdateDocumentDto'];
export type CreateDocumentVersion =
  components['schemas']['CreateDocumentVersionDto'];
export type DocumentVersion =
  components['schemas']['DocumentVersionResponseDto'];
export type DocumentContent =
  components['schemas']['DocumentContentResponseDto'];
export type ChangeDocumentStatus =
  components['schemas']['ChangeDocumentStatusDto'];
/** Estado destino válido de un documento (DocStatus). */
export type DocumentStatus = ChangeDocumentStatus['targetStatus'];
// --- Actividades recurrentes (FEAT-002): tipos del contrato OpenAPI ---
export type RecurringActivity =
  components['schemas']['RecurringActivityResponseDto'];
export type CreateRecurringActivity =
  components['schemas']['CreateRecurringActivityDto'];
export type UpdateRecurringActivity =
  components['schemas']['UpdateRecurringActivityDto'];
export type RecurringOccurrence =
  components['schemas']['OccurrenceResponseDto'];
export type PaginatedRecurringOccurrences =
  components['schemas']['PaginatedOccurrencesResponseDto'];
export type CompleteRecurringOccurrence =
  components['schemas']['CompleteOccurrenceDto'];
/** Cadencia de una actividad recurrente (Recurrence del backend). */
export type RecurrenceCadence = CreateRecurringActivity['cadence'];
/** Tipo de responsable de una definicion (ResponsibleKind). */
export type ResponsibleKind = CreateRecurringActivity['responsibleKind'];
/** Estado de una ocurrencia (OccurrenceStatus). */
export type OccurrenceStatus = RecurringOccurrence['status'];
/** Query de GET /recurring-activities/occurrences del contrato. */
export type RecurringOccurrencesQuery = NonNullable<
  paths['/recurring-activities/occurrences']['get']['parameters']['query']
>;
// --- Actividades recurrentes (FEAT-003): panel de cumplimiento ---
export type RecurringCompliance =
  components['schemas']['ComplianceResponseDto'];
export type RecurringComplianceMetrics =
  components['schemas']['ComplianceMetricsDto'];
export type RecurringComplianceByActivity =
  components['schemas']['ComplianceByActivityDto'];
export type RecurringComplianceByResponsible =
  components['schemas']['ComplianceByResponsibleDto'];
/** Query de GET /recurring-activities/compliance del contrato. */
export type RecurringComplianceQuery = NonNullable<
  paths['/recurring-activities/compliance']['get']['parameters']['query']
>;
// --- Administracion de sistema (rol ADMIN + SMTP en runtime) ---
export type SmtpConfig = components['schemas']['SmtpConfigResponseDto'];
export type UpdateSmtpConfig = components['schemas']['UpdateSmtpConfigDto'];
export type SmtpTestRequest = components['schemas']['SmtpTestRequestDto'];
export type SmtpTestResult = components['schemas']['SmtpTestResultDto'];
export type AdminUser = components['schemas']['AdminUserResponseDto'];
export type SetAdminFlag = components['schemas']['SetAdminFlagDto'];
/** Fuente efectiva de la configuración SMTP (db | env | none). */
export type SmtpConfigSource = SmtpConfig['source'];
// --- IA Fase 1 (configuración de agentes + sugerencia de triage) ---
/** Estado combinado de IA (GET /admin/ai/config): global + agentes + catalogo de modelos. */
export type AiConfig = components['schemas']['AiConfigResponseDto'];
export type AiGlobalConfig = components['schemas']['AiGlobalConfigResponseDto'];
export type AiAgentConfig = components['schemas']['AiAgentConfigResponseDto'];
export type AiModelCatalogEntry =
  components['schemas']['AiModelCatalogEntryDto'];
/** Consumo de IA del mes y estado del presupuesto (GET /admin/ai/usage). */
export type AiUsageSummary = components['schemas']['AiUsageSummaryDto'];
export type AiBudgetStatus = components['schemas']['AiBudgetStatusDto'];
export type AiUsageBreakdown = components['schemas']['AiUsageBreakdownDto'];
export type CreateAiModel = components['schemas']['CreateAiModelDto'];
export type UpdateAiModel = components['schemas']['UpdateAiModelDto'];
export type UpdateAiGlobalConfig =
  components['schemas']['UpdateAiGlobalConfigDto'];
export type UpdateAiAgentConfig =
  components['schemas']['UpdateAiAgentConfigDto'];
/** Resultado de la prueba de conexión de un agente ({ ok, message }). */
export type AiConnectionTest = components['schemas']['AiConnectionTestDto'];
/** Sugerencia de triage generada por IA (no persiste nada). */
export type TriageSuggestion =
  components['schemas']['TriageSuggestionResponseDto'];
export type DuplicateCandidate =
  components['schemas']['DuplicateCandidateDto'];
// --- Asistente de IA (BL-032 F2) ---
export type AssistantStatus = components['schemas']['AssistantStatusDto'];
export type ConversationSummary = components['schemas']['ConversationSummaryDto'];
export type ConversationDetail = components['schemas']['ConversationDetailDto'];
export type ConversationMessage = components['schemas']['ConversationMessageDto'];
export type ChatRequest = components['schemas']['ChatRequestDto'];
/** Archivo adjunto del chat con el texto que el asistente extrajo (BL-032 F4a). */
export type Attachment = components['schemas']['AttachmentDto'];
export type AttachmentLimits = components['schemas']['AttachmentLimitsDto'];
/** Propuesta de acción del asistente (se ejecuta solo al confirmarla la persona). */
export type Proposal = components['schemas']['ProposalDto'];
/** Modo de credenciales de IA (iam-role | access-keys). */
export type AiCredentialMode = AiGlobalConfig['credentialMode'];
/**
 * Clave de localStorage donde el selector de usuario (dev) guarda el
 * identifier del actor actual. Mecanismo exclusivo de desarrollo (design 3.2).
 */
export const ACTOR_STORAGE_KEY = 'actorId';
/**
 * Claves heredadas de la sesión en localStorage (token JWT y usuario). La
 * sesión vive ahora en una cookie HttpOnly que JS no puede leer; estas claves
 * solo se conservan para purgarlas al cargar (migración, ver purgeLegacySession).
 */
export const LEGACY_TOKEN_STORAGE_KEY = 'authToken';
export const LEGACY_USER_STORAGE_KEY = 'authUser';
/**
 * Pista no sensible de que hubo una sesión (valor '1'). No concede nada: solo
 * permite distinguir «la sesión caducó» de «nunca hubo sesión».
 */
export const SESSION_HINT_STORAGE_KEY = 'authSessionHint';
/** Cabecera propia que exige la API en escrituras autenticadas por cookie (CSRF). */
export const CSRF_HEADER_NAME = 'X-Portal-Csrf';

/** Borra el token y el usuario heredados de localStorage (migración a cookie). */
export function purgeLegacySession(): void {
  try {
    window.localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_USER_STORAGE_KEY);
  } catch {
    // Almacenamiento no disponible: no hay nada que borrar.
  }
}
/**
 * URL base de la API, leida de la configuración publica del frontend.
 * No es un secreto (no contiene credenciales). Si falta, se produce un error
 * entendible en lugar de usar un valor hardcodeado.
 */
const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
if (!baseUrl) {
  throw new Error(
    'Falta la configuración NEXT_PUBLIC_API_BASE_URL. Define la URL de la API ' +
      'en apps/web/.env.local (ver apps/web/.env.example).',
  );
}
/**
 * Instancia reutilizable del cliente tipado generado desde OpenAPI.
 */
export const api = createApiClient({
  baseUrl,
  // En jwt la sesión es una cookie HttpOnly: 'include' la envía también cuando
  // la API está en otro origen (desarrollo). En dev-header no hay cookie.
  ...(getAuthMode() === 'jwt' ? { credentials: 'include' as const } : {}),
});
/**
 * Cabeceras de identidad segun el modo de autenticación, nunca ambas. Solo
 * corre en el navegador; en el servidor no se anade cabecera.
 *
 * - modo 'jwt': la identidad viaja en la cookie HttpOnly `portal_session` (el
 *   cliente no ve el token). Solo se añade la cabecera propia anti-CSRF que la
 *   API exige en escrituras autenticadas por cookie.
 * - modo 'dev-header': se mantiene el comportamiento historico de X-Actor-Id
 *   leyendo el actor seleccionado en el selector dev (design 5.3).
 */
export function authHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  if (getAuthMode() === 'jwt') {
    return { [CSRF_HEADER_NAME]: '1' };
  }
  const actorId = window.localStorage.getItem(ACTOR_STORAGE_KEY);
  return actorId ? { 'X-Actor-Id': actorId } : {};
}

/** URL base de la API (la usan las llamadas que no pasan por el cliente tipado, como el stream SSE). */
export const apiBaseUrl: string = baseUrl;

api.use({
  onRequest({ request }) {
    for (const [name, value] of Object.entries(authHeaders())) {
      request.headers.set(name, value);
    }
    return request;
  },
  // Sesión abierta marcada después: un 403 con el código de cambio obligatorio
  // avisa al ActorProvider para que recargue permisos y el guard redirija.
  async onResponse({ response }) {
    if (response.status === 403 && typeof window !== 'undefined') {
      try {
        const body: unknown = await response.clone().json();
        if (isPasswordChangeRequiredBody(body)) {
          window.dispatchEvent(new CustomEvent(PASSWORD_CHANGE_REQUIRED_EVENT));
        }
      } catch {
        // Cuerpo no JSON: no es el 403 que interesa.
      }
    }
    return undefined;
  },
});

// --- Actividades recurrentes: tablero, calendario, evidencias y vista previa ---
/** Estado de presentación de una ocurrencia (displayStatus de la API). */
export type OccurrenceDisplayStatus =
  components['schemas']['OccurrenceDisplayStatus'];
export type RecurringBoard = components['schemas']['OccurrenceBoardResponseDto'];
export type RecurringBoardWeek = components['schemas']['BoardWeekDto'];
export type RecurringMyWork =
  components['schemas']['MyWorkOccurrencesResponseDto'];
export type RecurringOccurrenceEvidence =
  components['schemas']['OccurrenceEvidenceResponseDto'];
export type RecurringEvidenceDownload =
  components['schemas']['EvidenceDownloadDto'];
export type RecurrencePreview =
  components['schemas']['RecurrencePreviewResponseDto'];
export type RecurringComplianceByPerson =
  components['schemas']['ComplianceByPersonDto'];
/** Query de GET /recurring-activities/occurrences/calendar del contrato. */
export type RecurringCalendarQuery = NonNullable<
  paths['/recurring-activities/occurrences/calendar']['get']['parameters']['query']
>;
/** Query de GET /recurring-activities/preview del contrato. */
export type RecurrencePreviewQuery = NonNullable<
  paths['/recurring-activities/preview']['get']['parameters']['query']
>;
/** Query de GET /recurring-activities/occurrences/board del contrato. */
export type RecurringBoardQuery = NonNullable<
  paths['/recurring-activities/occurrences/board']['get']['parameters']['query']
>;