import { UnprocessableEntityException } from '@nestjs/common';
import type { AuthPrincipal } from '../src/common/auth/auth.types';
import type { PrismaService } from '../src/common/database/prisma.service';
import { TasksService } from '../src/tasks/tasks.service';

describe('TasksService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['tasks.read', 'tasks.write'],
  };

  it('always scopes task lists to the active tenant', async () => {
    let capturedArgs: unknown;
    const findMany = (args: unknown): Promise<never[]> => {
      capturedArgs = args;
      return Promise.resolve([]);
    };
    const prisma = { task: { findMany } } as unknown as PrismaService;
    const service = new TasksService(prisma);

    await service.list(principal, { limit: 25 });

    const args = capturedArgs as {
      where: { organizationId: string; deletedAt: null };
    };
    expect(args.where.organizationId).toBe(principal.organizationId);
    expect(args.where.deletedAt).toBeNull();
  });

  it('rejects a visit that belongs to another customer', async () => {
    const transaction = jest.fn();
    const prisma = {
      customer: {
        findFirst: () => Promise.resolve({ id: 'customer-a' }),
      },
      visit: {
        findFirst: () =>
          Promise.resolve({ id: 'visit-a', customerId: 'customer-b' }),
      },
      $transaction: transaction,
    } as unknown as PrismaService;
    const service = new TasksService(prisma);

    await expect(
      service.create(principal, {
        customerId: '44444444-4444-4444-8444-444444444444',
        visitId: '55555555-5555-4555-8555-555555555555',
        title: 'Follow up',
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(transaction).not.toHaveBeenCalled();
  });
});
