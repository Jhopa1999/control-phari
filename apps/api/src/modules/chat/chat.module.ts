import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { ChatAccessService } from './chat-access.service';
import { ChatConversationsService } from './chat-conversations.service';
import { CHAT_EVENT_BUS } from './chat-events';
import { ChatEventsService } from './chat-events.service';
import { ChatMessagesService } from './chat-messages.service';
import { ChatParamsService } from './chat-params.service';
import { ChatProcessSyncService } from './chat-process-sync.service';
import { ChatUnreadService } from './chat-unread.service';
import { ChatController } from './chat.controller';

/**
 * Chat de GIBO (BL-091, fase 1): mensajes directos, grupos y canales con
 * tiempo real por SSE. NotificationModule es global. Exporta la sincronización
 * de canales de proceso para que grants, procesos y usuarios la invoquen.
 */
@Module({
  imports: [PrismaModule, AuthModule, AuditModule],
  controllers: [ChatController],
  providers: [
    ChatEventsService,
    { provide: CHAT_EVENT_BUS, useExisting: ChatEventsService },
    ChatParamsService,
    ChatAccessService,
    ChatUnreadService,
    ChatMessagesService,
    ChatConversationsService,
    ChatProcessSyncService,
  ],
  exports: [ChatProcessSyncService, ChatEventsService, CHAT_EVENT_BUS],
})
export class ChatModule {}
