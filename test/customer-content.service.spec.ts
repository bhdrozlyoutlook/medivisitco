import { NotFoundException } from '@nestjs/common';
import type { AuthPrincipal } from '../src/common/auth/auth.types';
import type { PrismaService } from '../src/common/database/prisma.service';
import type { FileStorage } from '../src/common/storage/file-storage';
import { CustomerContentService } from '../src/customers/customer-content.service';

describe('CustomerContentService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['customers.read', 'customers.write'],
  };
  const customerId = '44444444-4444-4444-8444-444444444444';

  function storageMock(overrides: Partial<FileStorage> = {}): FileStorage {
    return {
      providerName: 'test',
      save: jest.fn().mockResolvedValue('tenant/customer/file'),
      read: jest.fn().mockResolvedValue(Buffer.from('content')),
      remove: jest.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

  it('scopes note lists to the active tenant and customer', async () => {
    let capturedArgs: unknown;
    const prisma = {
      customer: { findFirst: () => Promise.resolve({ id: customerId }) },
      customerNote: {
        findMany: (args: unknown) => {
          capturedArgs = args;
          return Promise.resolve([]);
        },
      },
    } as unknown as PrismaService;
    const service = new CustomerContentService(prisma, storageMock());

    await service.listNotes(principal, customerId, { limit: 25 });

    expect(capturedArgs).toMatchObject({
      where: {
        organizationId: principal.organizationId,
        customerId,
        deletedAt: null,
      },
    });
  });

  it('does not store a file when the customer is outside the tenant', async () => {
    const save = jest.fn().mockResolvedValue('tenant/customer/file');
    const storage = storageMock({ save });
    const prisma = {
      customer: { findFirst: () => Promise.resolve(null) },
    } as unknown as PrismaService;
    const service = new CustomerContentService(prisma, storage);

    await expect(
      service.uploadAttachment(principal, customerId, {
        originalname: 'photo.png',
        mimetype: 'image/png',
        size: 3,
        buffer: Buffer.from('png'),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(save).not.toHaveBeenCalled();
  });

  it('stores only attachment metadata in PostgreSQL and serializes size safely', async () => {
    let createArgs: unknown;
    const storage = storageMock();
    const tx = {
      customerAttachment: {
        create: (args: { data: { sizeBytes: bigint } }) => {
          createArgs = args;
          return Promise.resolve({
            id: '55555555-5555-4555-8555-555555555555',
            ...args.data,
            originalName: 'rapor.pdf',
            mimeType: 'application/pdf',
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
            author: {
              id: principal.userId,
              displayName: principal.displayName,
            },
          });
        },
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      customer: { findFirst: () => Promise.resolve({ id: customerId }) },
      $transaction: (callback: (client: typeof tx) => unknown) => callback(tx),
    } as unknown as PrismaService;
    const service = new CustomerContentService(prisma, storage);

    const result = await service.uploadAttachment(principal, customerId, {
      originalname: '../rapor.pdf',
      mimetype: 'application/pdf',
      size: 7,
      buffer: Buffer.from('content'),
    });

    expect(createArgs).toMatchObject({
      data: {
        organizationId: principal.organizationId,
        customerId,
        storageKey: 'tenant/customer/file',
        originalName: 'rapor.pdf',
        sizeBytes: 7n,
      },
    });
    expect(result.sizeBytes).toBe(7);
    expect(result).not.toHaveProperty('buffer');
  });
});
