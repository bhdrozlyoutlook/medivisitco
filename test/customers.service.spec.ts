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

  it('scopes customer profile visits and tasks to the requested tenant', async () => {
    let visitArgs: unknown;
    let taskArgs: unknown;
    let noteArgs: unknown;
    let attachmentArgs: unknown;
    let contactArgs: unknown;
    const prisma = {
      customer: {
        findFirst: () =>
          Promise.resolve({
            id: '44444444-4444-4444-8444-444444444444',
            organizationId: principal.organizationId,
          }),
      },
      visit: {
        findMany: (args: unknown) => {
          visitArgs = args;
          return Promise.resolve([]);
        },
        count: () => Promise.resolve(0),
      },
      task: {
        findMany: (args: unknown) => {
          taskArgs = args;
          return Promise.resolve([]);
        },
        count: () => Promise.resolve(0),
      },
      customerNote: {
        findMany: (args: unknown) => {
          noteArgs = args;
          return Promise.resolve([]);
        },
        count: () => Promise.resolve(0),
      },
      customerAttachment: {
        findMany: (args: unknown) => {
          attachmentArgs = args;
          return Promise.resolve([]);
        },
        count: () => Promise.resolve(0),
      },
      customerContact: {
        findMany: (args: unknown) => {
          contactArgs = args;
          return Promise.resolve([]);
        },
        count: () => Promise.resolve(0),
      },
      user: { findMany: () => Promise.resolve([]) },
    } as unknown as PrismaService;
    const service = new CustomersService(prisma);
    const customerId = '44444444-4444-4444-8444-444444444444';

    await service.getProfile(principal, customerId);

    const visits = visitArgs as {
      where: { organizationId: string; customerId: string; deletedAt: null };
    };
    const tasks = taskArgs as {
      where: { organizationId: string; customerId: string; deletedAt: null };
    };
    const notes = noteArgs as {
      where: { organizationId: string; customerId: string; deletedAt: null };
    };
    const attachments = attachmentArgs as {
      where: { organizationId: string; customerId: string; deletedAt: null };
    };
    const contacts = contactArgs as {
      where: { organizationId: string; customerId: string; deletedAt: null };
    };
    expect(visits.where).toEqual({
      organizationId: principal.organizationId,
      customerId,
      deletedAt: null,
    });
    expect(tasks.where).toEqual(visits.where);
    expect(notes.where).toEqual(visits.where);
    expect(attachments.where).toEqual(visits.where);
    expect(contacts.where).toEqual(visits.where);
  });
});
