import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AccessTokenController } from './access-token.controller';
import { AccessTokenService } from './access-token.service';
import { AdminAccessTokenController } from './admin-access-token.controller';
import { CurrentActor } from './current-actor';
import { DENY_ACCESS_TOKEN_KEY } from './deny-access-token.decorator';
import {
  AccessTokenSettingsDto,
  CreateAccessTokenDto,
  ListAccessTokensDto,
} from './dto/access-token.dto';
import { RoleCode } from './role-code';
import { ROLES_KEY } from './roles.decorator';

const actor = { userId: 'u1' } as unknown as CurrentActor;

function service() {
  return {
    listMine: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ token: 'cphpat_x' }),
    revoke: jest.fn().mockResolvedValue({ status: 'REVOKED' }),
    listAll: jest.fn().mockResolvedValue({ data: [] }),
    getSettings: jest.fn().mockResolvedValue({ maxDays: 365 }),
    updateMaxDays: jest.fn().mockResolvedValue({ maxDays: 90 }),
  };
}

describe('AccessTokenController (me)', () => {
  it('pasa el actor al servicio y revoca como no administrador', async () => {
    const svc = service();
    const controller = new AccessTokenController(svc as unknown as AccessTokenService);
    await controller.list(actor);
    expect(svc.listMine).toHaveBeenCalledWith(actor);
    const dto = { name: 'a', durationDays: 30 };
    await controller.create(actor, dto);
    expect(svc.create).toHaveBeenCalledWith(actor, dto);
    await controller.revoke(actor, 'id-1');
    expect(svc.revoke).toHaveBeenCalledWith(actor, 'id-1', false);
  });

  it('está marcado con @DenyAccessToken', () => {
    expect(Reflect.getMetadata(DENY_ACCESS_TOKEN_KEY, AccessTokenController)).toBe(true);
  });
});

describe('AdminAccessTokenController', () => {
  it('exige ADMIN y niega los tokens de acceso a nivel de clase', () => {
    expect(Reflect.getMetadata(ROLES_KEY, AdminAccessTokenController)).toEqual([RoleCode.ADMIN]);
    expect(Reflect.getMetadata(DENY_ACCESS_TOKEN_KEY, AdminAccessTokenController)).toBe(true);
  });

  it('delega listado, ajustes y revocación como administrador', async () => {
    const svc = service();
    const controller = new AdminAccessTokenController(svc as unknown as AccessTokenService);
    const filters = { q: 'ana' } as ListAccessTokensDto;
    await controller.list(filters);
    expect(svc.listAll).toHaveBeenCalledWith(filters);
    await controller.getSettings();
    await controller.updateSettings(actor, { maxDays: 90 });
    expect(svc.updateMaxDays).toHaveBeenCalledWith(actor, 90);
    await controller.revoke(actor, 'id-1');
    expect(svc.revoke).toHaveBeenCalledWith(actor, 'id-1', true);
  });
});

describe('DTO de tokens de acceso', () => {
  const errors = (cls: new () => object, plain: object) => validateSync(plainToInstance(cls, plain));

  it('crear: acepta 30/90/180/365 y rechaza otras duraciones o nombre vacío o largo', () => {
    for (const durationDays of [30, 90, 180, 365]) {
      expect(errors(CreateAccessTokenDto, { name: 'a', durationDays })).toHaveLength(0);
    }
    expect(errors(CreateAccessTokenDto, { name: 'a', durationDays: 45 }).length).toBeGreaterThan(0);
    expect(errors(CreateAccessTokenDto, { name: '  ', durationDays: 30 }).length).toBeGreaterThan(0);
    expect(errors(CreateAccessTokenDto, { name: 'x'.repeat(81), durationDays: 30 }).length).toBeGreaterThan(0);
  });

  it('ajustes: entero entre 30 y 365', () => {
    expect(errors(AccessTokenSettingsDto, { maxDays: 30 })).toHaveLength(0);
    expect(errors(AccessTokenSettingsDto, { maxDays: 365 })).toHaveLength(0);
    expect(errors(AccessTokenSettingsDto, { maxDays: 29 }).length).toBeGreaterThan(0);
    expect(errors(AccessTokenSettingsDto, { maxDays: 366 }).length).toBeGreaterThan(0);
    expect(errors(AccessTokenSettingsDto, { maxDays: 90.5 }).length).toBeGreaterThan(0);
  });

  it('listado: estado válido o error', () => {
    expect(errors(ListAccessTokensDto, { status: 'ACTIVE' })).toHaveLength(0);
    expect(errors(ListAccessTokensDto, { status: 'EXPIRING' }).length).toBeGreaterThan(0);
  });
});
