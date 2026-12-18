import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { ChatModule } from '../chat/chat.module';
import { RequestModule } from '../request/request.module';
import { ProjectNoteAccessService } from './project-note-access.service';
import { ProjectNoteMapperService } from './project-note-mapper.service';
import { ProjectNoteParamsService } from './project-note-params.service';
import { ProjectNoteRealtimeService } from './project-note-realtime.service';
import { ProjectNoteTimelineService } from './project-note-timeline.service';
import { ProjectNoteController } from './project-note.controller';
import { ProjectNoteService } from './project-note.service';
import { RestrictionPeriodService } from './restriction-period.service';

/**
 * Bitácora del proyecto (BL-095, fases 1 y 2): notas con trazabilidad, línea de
 * tiempo y periodos de restricción. Reutiliza el alcance de lectura de
 * RequestModule y el bus de eventos del chat (ChatModule). NotificationModule es
 * global. Exporta RestrictionPeriodService para que los módulos plan y gobierno
 * abran y cierren periodos dentro de la transacción del bloqueo.
 */
@Module({
  imports: [PrismaModule, AuthModule, AuditModule, RequestModule, ChatModule],
  controllers: [ProjectNoteController],
  providers: [
    ProjectNoteParamsService,
    ProjectNoteAccessService,
    ProjectNoteRealtimeService,
    ProjectNoteMapperService,
    ProjectNoteService,
    ProjectNoteTimelineService,
    RestrictionPeriodService,
  ],
  exports: [RestrictionPeriodService],
})
export class ProjectNoteModule {}