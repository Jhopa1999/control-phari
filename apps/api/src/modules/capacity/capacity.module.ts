import { Module } from '@nestjs/common';
import { PrismaModule } from '../../database/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { CapacityController } from './capacity.controller';
import { CapacityService } from './capacity.service';
import { CapacityScopeService } from './capacity-scope.service';
import { CapacityWeeklyController } from './capacity-weekly.controller';
import { CapacityScheduleService } from './capacity-schedule.service';
import { CapacityWeeklyService } from './capacity-weekly.service';
import { CapacityParamsService } from './capacity-params.service';

/**
 * Modulo de capacidad (design §3.2): disponibilidad mensual, asignaciones de
 * horas y resumen de carga, más la capacidad semanal (BL-087): horarios,
 * festivos, matriz semanal y datos faltantes. Importa PrismaModule, AuthModule
 * y AuditModule como los modulos de Fases 1-3.
 */
@Module({
  imports: [PrismaModule, AuthModule, AuditModule],
  controllers: [CapacityController, CapacityWeeklyController],
  providers: [
    CapacityService,
    CapacityScopeService,
    CapacityScheduleService,
    CapacityWeeklyService,
    CapacityParamsService,
  ],
})
export class CapacityModule {}
