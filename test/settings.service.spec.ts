import { BadRequestException } from '@nestjs/common';
import type { AuthPrincipal } from '../src/common/auth/auth.types';
import type { PrismaService } from '../src/common/database/prisma.service';
import { SettingsService } from '../src/settings/settings.service';

describe('SettingsService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['settings.manage'],
  };

  it('rejects invalid time zones before opening a transaction', async () => {
    const transaction = jest.fn();
    const prisma = {
      organization: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: principal.organizationId }),
      },
      $transaction: transaction,
    } as unknown as PrismaService;
    const service = new SettingsService(prisma);

    await expect(
      service.updateOrganization(principal, { timeZone: 'Invalid/Nowhere' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('scopes audit log cursors to the active tenant', async () => {
    let capturedArgs: unknown;
    const findFirst = (args: unknown): Promise<null> => {
      capturedArgs = args;
      return Promise.resolve(null);
    };
    const prisma = {
      auditLog: { findFirst },
    } as unknown as PrismaService;
    const service = new SettingsService(prisma);

    await expect(
      service.listAuditLogs(principal, {
        limit: 25,
        cursor: 'eyJpZCI6IjMzMzMzMzMzLTMzMzMtNDMzMy04MzMzLTMzMzMzMzMzMzMzMyJ9',
      }),
    ).rejects.toThrow('Pagination cursor not found');
    const args = capturedArgs as { where: { organizationId: string } };
    expect(args.where.organizationId).toBe(principal.organizationId);
  });
});
