import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import type { AssetModel } from '../../generated/prisma/models/Asset';
import { CurrentActor } from '../auth/current-actor';
import { RoleCode } from '../auth/role-code';

type AssetVisibilities = {
  visibilities?: Array<{ processId: string }>;
};
type AssetWithVisibilities = Pick<AssetModel, 'processId'> & AssetVisibilities;

/**
 * Fuente unica de verdad del alcance de activos y documentos (design §2.2),
 * analogo a `capacity-scope.service.ts`. La LECTURA no distingue rol
 * (`assetScopeWhere`): integrante y lider leen igual sus procesos con grant
 * activo; el jefe ve todo. La visibilidad del activo es generica: propietario
 * (`Asset.processId`) union la tabla puente `AssetProcessVisibility`. La
 * frontera POR ROL de ESCRITURA del activo (crear/editar/cambiar estado) vive
 * en `requireAssetGovernor` (solo jefe). `requireAssetWritable` y
 * `requireProcessManager` rigen la gestion DOCUMENTAL y evaluan contra los
 * procesos AUTORIZADOS del activo (propietario union visibilidades): el lider
 * de cualquiera de ellos gestiona y carga; el integrante de cualquiera solo
 * propone en BORRADOR; solo el jefe aprueba. Politica: 404 fuera de alcance de lectura, 403 rol insuficiente.
 */
@Injectable()
export class KnowledgeScopeService {
  /**
   * Lectura/consulta (design §2.2/§a). Jefe = sin frontera (`{}`); el resto =
   * activos cuyo proceso PROPIETARIO (`processId`) O alguna fila de visibilidad
   * (`AssetProcessVisibility`) cae en sus procesos con grant activo
   * (`scopedProcessIds`, union de grants, sin mirar roleCode). Fuera de este
   * `where` -> 404 (findFirst no encuentra).
   */
  assetScopeWhere(actor: CurrentActor): Prisma.AssetWhereInput {
    if (actor.isJefeArea) {
      return {};
    }
    const ids = Array.from(actor.scopedProcessIds);
    return {
      OR: [
        { processId: { in: ids } },
        { visibilities: { some: { processId: { in: ids } } } },
      ],
    };
  }

  /**
   * Gobernanza de ESCRITURA del activo (design §c): crear/editar/cambiar estado
   * es exclusivo del jefe de area. ADMIN no escribe activos (regla de negocio
   * del area, no operacion de sistema). Fuente de verdad en el servicio; el
   * guard `@Roles(JEFE_AREA)` es la ruta primaria de 403.
   */
  requireAssetGovernor(actor: CurrentActor): void {
    if (actor.isJefeArea) {
      return;
    }
    throw new ForbiddenException(
      'Solo el jefe de área puede crear, editar o cambiar el estado de un activo.',
    );
  }

  /**
   * Procesos autorizados del activo: propietario (`processId`) union las filas
   * de `AssetProcessVisibility`. Sin `visibilities` cargadas solo cuenta el
   * propietario.
   */
  authorizedProcessIds(asset: AssetWithVisibilities): string[] {
    const ids = new Set<string>([asset.processId]);
    for (const visibility of asset.visibilities ?? []) {
      ids.add(visibility.processId);
    }
    return Array.from(ids);
  }

  /** Procesos donde el actor es LIDER_PROCESO (no cualquier grant). */
  private leaderProcessIds(actor: CurrentActor): string[] {
    return actor.grants
      .filter((grant) => grant.roleCode === RoleCode.LIDER_PROCESO)
      .map((grant) => grant.processId);
  }

  /**
   * Escritura/estado (design §2.2): jefe, o lider del proceso del activo. El
   * integrante con grant en el proceso solo puede crear/editar metadatos
   * mientras el activo permanezca en BORRADOR y la operacion no mueva el estado
   * (proponer); nunca cambiar el estado ni tocar un ACTIVO/RETIRADO. En otro
   * caso -> 403.
   */
  requireAssetWritable(
    actor: CurrentActor,
    asset: Pick<AssetModel, 'processId' | 'status'> & AssetVisibilities,
    nextStatus: string,
  ): void {
    if (actor.isJefeArea) {
      return;
    }
    const authorized = this.authorizedProcessIds(asset);
    const leaderIds = this.leaderProcessIds(actor);
    if (authorized.some((id) => leaderIds.includes(id))) {
      return;
    }
    const scoped = authorized.some((id) => actor.scopedProcessIds.has(id));
    const onlyBorrador = asset.status === 'BORRADOR' && nextStatus === 'BORRADOR';
    if (scoped && onlyBorrador) {
      return;
    }
    throw new ForbiddenException('Tu rol solo permite proponer en borrador.');
  }

  /**
   * Autoridad reservada a lider/jefe (design §2.3): cambiar el estado del
   * documento. El integrante nunca puede, aunque el activo este en BORRADOR.
   * Jefe ⇒ ok; lider del proceso del activo ⇒ ok; en otro caso ⇒ 403.
   */
  requireProcessManager(
    actor: CurrentActor,
    asset: Pick<AssetModel, 'processId'> & AssetVisibilities,
  ): void {
    if (actor.isJefeArea) {
      return;
    }
    const leaderIds = this.leaderProcessIds(actor);
    if (this.authorizedProcessIds(asset).some((id) => leaderIds.includes(id))) {
      return;
    }
    throw new ForbiddenException('Solo el líder del proceso o el jefe de área puede gestionar el estado.');
  }
}
