import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { ClosureRequirementsService } from './closure-requirements.service';

/**
 * Lectura de los documentos requeridos para el cierre (BL-099). Módulo ligero
 * (solo Prisma y las notificaciones globales) para que Documentos, Plan y Cierre
 * lo importen sin formar ciclos.
 */
@Module({
  imports: [PrismaModule],
  providers: [ClosureRequirementsService],
  exports: [ClosureRequirementsService],
})
export class ClosureRequirementsModule {}
