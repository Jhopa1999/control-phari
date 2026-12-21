import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { resolveParticipantProcessIds } from './request-participants';

function makePrisma(activeIds: string[]) {
  const findMany = jest.fn().mockImplementation(({ where }: { where: { id: { in: string[] } } }) =>
    Promise.resolve(where.id.in.filter((id) => activeIds.includes(id)).map((id) => ({ id }))),
  );
  return { prisma: { process: { findMany } } as unknown as PrismaService, findMany };
}

describe('resolveParticipantProcessIds', () => {
  it('antepone el principal y deduplica', async () => {
    const { prisma } = makePrisma(['b']);
    await expect(resolveParticipantProcessIds(prisma, 'a', ['a', 'b', 'b'])).resolves.toEqual(['a', 'b']);
  });

  it('un proceso inactivo (p. ej. FMAA retirado) no se acepta como participante nuevo', async () => {
    const { prisma, findMany } = makePrisma(['b']);
    await expect(resolveParticipantProcessIds(prisma, 'a', ['b', 'fmaa-inactivo'])).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ['b', 'fmaa-inactivo'] }, active: true } }));
  });
});
