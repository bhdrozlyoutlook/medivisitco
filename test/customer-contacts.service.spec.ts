import type { AuthPrincipal } from '../src/common/auth/auth.types';
import type { PrismaService } from '../src/common/database/prisma.service';
import { CustomerContactsService } from '../src/customers/customer-contacts.service';

describe('CustomerContactsService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['customers.read', 'customers.write'],
  };
  const customerId = '44444444-4444-4444-8444-444444444444';

  it('scopes contact lists to the active tenant and customer', async () => {
    let capturedArgs: unknown;
    const prisma = {
      customer: { findFirst: () => Promise.resolve({ id: customerId }) },
      customerContact: {
        findMany: (args: unknown) => {
          capturedArgs = args;
          return Promise.resolve([]);
        },
      },
    } as unknown as PrismaService;
    const service = new CustomerContactsService(prisma);

    await service.list(principal, customerId, { limit: 25 });

    expect(capturedArgs).toMatchObject({
      where: {
        organizationId: principal.organizationId,
        customerId,
        deletedAt: null,
      },
    });
  });

  it('automatically marks the first active contact as primary', async () => {
    let createArgs: unknown;
    let updateManyArgs: unknown;
    const updateMany = (args: unknown) => {
      updateManyArgs = args;
      return Promise.resolve({ count: 0 });
    };
    const tx = {
      customerContact: {
        count: jest.fn().mockResolvedValue(0),
        updateMany,
        create: (args: { data: Record<string, unknown> }) => {
          createArgs = args;
          return Promise.resolve({
            id: '55555555-5555-4555-8555-555555555555',
            ...args.data,
          });
        },
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      customer: { findFirst: () => Promise.resolve({ id: customerId }) },
      $transaction: (callback: (client: typeof tx) => unknown) => callback(tx),
    } as unknown as PrismaService;
    const service = new CustomerContactsService(prisma);

    await service.create(principal, customerId, {
      name: '  Ayşe Yılmaz  ',
      email: ' AYSE@EXAMPLE.COM ',
    });

    expect(createArgs).toMatchObject({
      data: {
        organizationId: principal.organizationId,
        customerId,
        name: 'Ayşe Yılmaz',
        email: 'ayse@example.com',
        isPrimary: true,
        createdBy: principal.userId,
      },
    });
    expect(updateManyArgs).toMatchObject({
      where: {
        organizationId: principal.organizationId,
        customerId,
        isPrimary: true,
      },
    });
  });

  it('clears the previous primary contact inside the same transaction', async () => {
    const contactId = '55555555-5555-4555-8555-555555555555';
    let updateManyArgs: unknown;
    const updateMany = (args: unknown) => {
      updateManyArgs = args;
      return Promise.resolve({ count: 1 });
    };
    const tx = {
      customerContact: {
        updateMany,
        update: jest.fn().mockResolvedValue({ id: contactId, isPrimary: true }),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      customerContact: {
        findFirst: () => Promise.resolve({ id: contactId }),
      },
      $transaction: (callback: (client: typeof tx) => unknown) => callback(tx),
    } as unknown as PrismaService;
    const service = new CustomerContactsService(prisma);

    await service.update(principal, customerId, contactId, {
      isPrimary: true,
    });

    expect(updateManyArgs).toMatchObject({
      where: {
        organizationId: principal.organizationId,
        customerId,
        isPrimary: true,
        NOT: { id: contactId },
      },
    });
  });
});
