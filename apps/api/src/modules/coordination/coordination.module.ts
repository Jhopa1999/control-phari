import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { MailModule } from '../mail/mail.module';
import { CoordinationScopeService } from './coordination-scope.service';
import { WorkflowStateService } from './workflow-state.service';
import { WorklogController } from './worklog/worklog.controller';
import { WorklogService } from './worklog/worklog.service';
import { WorklogEligibilityService } from './worklog/worklog-eligibility.service';
import { WorklogSuggestionService } from './worklog/worklog-suggestion.service';
import { RequestModule } from '../request/request.module';
import { CoordinationLookupController } from './coordination-lookup.controller';
import { MeetingController } from './meeting/meeting.controller';
import { MeetingService } from './meeting/meeting.service';
import { MeetingMinutesMailService } from './meeting/meeting-minutes-mail.service';
import { MeetingMinutesPdfService } from './meeting/meeting-minutes-pdf.service';
import { CommitmentController } from './commitment/commitment.controller';
import { CommitmentService } from './commitment/commitment.service';
import { CommitmentNoticeService } from './commitment/commitment-notice.service';
import { CommitmentNoticeScheduler } from './commitment/commitment-notice.scheduler';

/**
 * Modulo raiz de trabajo y coordinacion de Fase 5 (design §D0): tres
 * submodulos de SERVICE (worklog/meeting/commitment) que comparten
 * CoordinationScopeService (alcance por rol), WorkflowStateService (maquinas
 * minimas) y el helper de fecha. Importa PrismaModule/AuthModule/AuditModule
 * como los modulos de Fases 1-4.
 *
 * Orden de controllers (regla D0/MEDIUM-2, design §3.2): ninguna ruta estatica
 * comparte nivel con un `:param` de otro controller (prefijos propios por
 * recurso: /coordination/people, /worklog/*, /weekly-reports/*,
 * /meetings/*, /commitments/*). WorklogController (el de mas rutas estaticas) se
 * registra primero por precaucion, replicando plan.module.ts.
 */
@Module({
  imports: [PrismaModule, AuthModule, AuditModule, RequestModule, MailModule],
  controllers: [
    WorklogController,
    CoordinationLookupController,
    MeetingController,
    CommitmentController,
  ],
  providers: [
    CoordinationScopeService,
    WorkflowStateService,
    WorklogService,
    WorklogEligibilityService,
    WorklogSuggestionService,
    MeetingService,
    MeetingMinutesMailService,
    MeetingMinutesPdfService,
    CommitmentService,
    CommitmentNoticeService,
    CommitmentNoticeScheduler,
  ],
})
export class CoordinationModule {}
