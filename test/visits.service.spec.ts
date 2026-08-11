import type { AuthPrincipal } from '../src/common/auth/auth.types';
import { PrismaService } from '../src/common/database/prisma.service';
import { VisitsService } from '../src/visits/visits.service';
import { BadRequestException, ConflictException } from '@nestjs/common';

describe('VisitsService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['visits.read'],
  };

  it('applies tenant and calendar date range filters together', async () => {
    let capturedArgs: unknown;
    const findMany = (args: unknown): Promise<never[]> => {
      capturedArgs = args;
      return Promise.resolve([]);
    };
    const prisma = { visit: { findMany } } as unknown as PrismaService;
    const service = new VisitsService(prisma);
    const from = '2026-08-01T00:00:00.000Z';
    const to = '2026-09-01T00:00:00.000Z';

    await service.list(principal, { limit: 100, from, to });

    const args = capturedArgs as {
      where: {
        organizationId: string;
        deletedAt: null;
        scheduledAt: { gte: Date; lt: Date };
      };
    };
    expect(args.where.organizationId).toBe(principal.organizationId);
    expect(args.where.deletedAt).toBeNull();
    expect(args.where.scheduledAt.gte.toISOString()).toBe(from);
    expect(args.where.scheduledAt.lt.toISOString()).toBe(to);
  });

  it('requires an action and date when completion creates a follow-up task', async () => {
    const prisma = {
      visit: {
        findFirst: () =>
          Promise.resolve({
            id: '33333333-3333-4333-8333-333333333333',
            organizationId: principal.organizationId,
            customerId: '44444444-4444-4444-8444-444444444444',
            assignedUserId: principal.userId,
            status: 'IN_PROGRESS',
          }),
      },
    } as unknown as PrismaService;
    const service = new VisitsService(prisma);

    await expect(
      service.complete(principal, '33333333-3333-4333-8333-333333333333', {
        createFollowUpTask: true,
        outcome: 'FOLLOW_UP',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('only allows result editing after a visit is completed', async () => {
    const prisma = {
      visit: {
        findFirst: () =>
          Promise.resolve({
            id: '33333333-3333-4333-8333-333333333333',
            organizationId: principal.organizationId,
            customerId: '44444444-4444-4444-8444-444444444444',
            status: 'IN_PROGRESS',
          }),
      },
    } as unknown as PrismaService;
    const service = new VisitsService(prisma);

    await expect(
      service.updateResult(principal, '33333333-3333-4333-8333-333333333333', {
        resultSummary: 'Yeni sonuç',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
