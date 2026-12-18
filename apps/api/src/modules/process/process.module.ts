import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { ChatModule } from '../chat/chat.module';
import { ProcessController } from './process.controller';
import { ProcessService } from './process.service';

@Module({
  imports: [PrismaModule, AuthModule, AuditModule, ChatModule],
  controllers: [ProcessController],
  providers: [ProcessService],
})
export class ProcessModule {}
