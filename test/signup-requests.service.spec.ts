import { ConflictException } from '@nestjs/common';
import type { Prisma, SignupRequest } from '@prisma/client';
import type { PrismaService } from '../src/common/database/prisma.service';
import { SignupRequestsService } from '../src/signup-requests/signup-requests.service';

describe('SignupRequestsService', () => {
  const created = {
    id: '902a86ee-b5a7-49d9-b7dd-1af5f13f33b1',
    companyName: 'Medi Test',
    contactName: 'Test User',
    email: 'test@company.com',
  } as SignupRequest;

  function setup(existing: { id: string } | null = null) {
    const create = jest
      .fn<Promise<SignupRequest>, [Prisma.SignupRequestCreateArgs]>()
      .mockResolvedValue(created);
    const prisma = {
      signupRequest: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create,
      },
    } as unknown as PrismaService;
    return {
      service: new SignupRequestsService(prisma),
      create,
    };
  }

  it('normalizes public application data before storing it', async () => {
    const { service, create } = setup();
    await expect(
      service.create({
        companyName: '  Medi Test  ',
        contactName: '  Test User ',
        email: ' TEST@Company.COM ',
        phone: '  ',
        estimatedUserCount: 10,
      }),
    ).resolves.toBe(created);

    expect(create).toHaveBeenCalledWith({
      data: {
        companyName: 'Medi Test',
        contactName: 'Test User',
        email: 'test@company.com',
        phone: null,
        sector: null,
        estimatedUserCount: 10,
        message: null,
      },
    });
  });

  it('rejects a duplicate pending or approved email', async () => {
    const { service } = setup({ id: created.id });
    await expect(
      service.create({
        companyName: 'Medi Test',
        contactName: 'Test User',
        email: 'test@company.com',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
