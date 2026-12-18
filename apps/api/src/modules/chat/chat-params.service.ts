import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  CHAT_PARAM_CATALOG,
  CHAT_PARAM_CODES,
  ChatParams,
  parseChatParams,
} from './chat-params';

/**
 * Lee los parámetros del chat de la maestra `CHAT_PARAM` (activos). Si la
 * lectura falla se aplican los valores por defecto.
 */
@Injectable()
export class ChatParamsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(): Promise<ChatParams> {
    let rows: Array<{ code: string; label: string }> = [];
    try {
      rows = await this.prisma.catalogItem.findMany({
        where: {
          catalog: CHAT_PARAM_CATALOG,
          active: true,
          code: { in: Object.values(CHAT_PARAM_CODES) },
        },
        select: { code: true, label: true },
      });
    } catch {
      // Sin acceso a la maestra se aplican los valores por defecto.
    }
    return parseChatParams(rows);
  }
}
