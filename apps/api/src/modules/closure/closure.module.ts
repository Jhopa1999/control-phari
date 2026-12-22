import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { RequestModule } from '../request/request.module';
import { StorageModule } from '../storage/storage.module';
import { ClosureRequirementsModule } from './closure-requirements.module';
import { ClosureRequirementsController } from './closure-requirements.controller';
import { ClosureRequirementsAdminService } from './closure-requirements-admin.service';
import { ClosureController } from './closure.controller';
import { ClosureService } from './closure.service';

/** Cierre formal de proyectos (CIE-01). Reusa RequestStateService. */
@Module({
  imports: [PrismaModule, AuthModule, AuditModule, RequestModule, StorageModule, ClosureRequirementsModule],
  controllers: [ClosureController, ClosureRequirementsController],
  providers: [ClosureService, ClosureRequirementsAdminService],
})
export class ClosureModule {}
