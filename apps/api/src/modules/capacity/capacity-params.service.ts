import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  CAPACITY_PARAM_CATALOG,
  CAPACITY_PARAM_CODES,
  CapacityParams,
  parseCapacityParams,
} from './weekly/capacity-params';

/**
 * Lee los parámetros de la capacidad semanal de la maestra `CAPACITY_PARAM`
 * (activos). Si la lectura falla se aplican los valores por defecto.
 */
@Injectable()
export class CapacityParamsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<CapacityParams> {
    let rows: Array<{ code: string; label: string }> = [];
    try {
      rows = await this.prisma.catalogItem.findMany({
        where: {
          catalog: CAPACITY_PARAM_CATALOG,
          active: true,
          code: { in: Object.values(CAPACITY_PARAM_CODES) },
        },
        select: { code: true, label: true },
      });
    } catch {
      // Sin acceso a la maestra se aplican los valores por defecto.
    }
    return parseCapacityParams(rows);
  }
}
