import type { AuthPrincipal } from '../src/common/auth/auth.types';
import { PrismaService } from '../src/common/database/prisma.service';
import { CustomersService } from '../src/customers/customers.service';

describe('CustomersService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['customers.read'],
  };

  it('always applies tenant and soft-delete filters to list queries', async () => {
    let capturedArgs: unknown;
    const findMany = (args: unknown): Promise<never[]> => {
      capturedArgs = args;
      return Promise.resolve([]);
    };
    const prisma = { customer: { findMany } } as unknown as PrismaService;
    const service = new CustomersService(prisma);

    await service.list(principal, { limit: 25 });

    const args = capturedArgs as {
      where: { organizationId: string; deletedAt: null };
    };
    expect(args.where.organizationId).toBe(principal.organizationId);
    expect(args.where.deletedAt).toBeNull();
  });
});
