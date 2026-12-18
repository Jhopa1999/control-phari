import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  PROJECT_NOTE_PARAM_CATALOG,
  PROJECT_NOTE_PARAM_CODES,
  ProjectNoteParams,
  parseProjectNoteParams,
} from './project-note-params';

/**
 * Lee los parámetros de la bitácora de la maestra `PROJECT_NOTE_PARAM`
 * (activos). Si la lectura falla se aplican los valores por defecto.
 */
@Injectable()
export class ProjectNoteParamsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<ProjectNoteParams> {
    let rows: Array<{ code: string; label: string }> = [];
    try {
      rows = await this.prisma.catalogItem.findMany({
        where: {
          catalog: PROJECT_NOTE_PARAM_CATALOG,
          active: true,
          code: { in: Object.values(PROJECT_NOTE_PARAM_CODES) },
        },
        select: { code: true, label: true },
      });
    } catch {
      // Sin acceso a la maestra se aplican los valores por defecto.
    }
    return parseProjectNoteParams(rows);
  }
}