import type { AuthPrincipal } from '../src/common/auth/auth.types';
import { PrismaService } from '../src/common/database/prisma.service';
import { NotificationsService } from '../src/notifications/notifications.service';

describe('NotificationsService', () => {
  const principal: AuthPrincipal = {
    organizationId: '11111111-1111-4111-8111-111111111111',
    userId: '22222222-2222-4222-8222-222222222222',
    email: 'demo@example.com',
    displayName: 'Demo User',
    roles: ['Admin'],
    permissions: ['tasks.read'],
  };

  it('creates tenant and user scoped reminders for due tasks and visits', async () => {
    const taskDueAt = new Date(Date.now() - 60_000);
    const visitScheduledAt = new Date(Date.now() + 60 * 60_000);
    let createdData: Array<Record<string, unknown>> = [];
    const prisma = {
      task: {
        findMany: () =>
          Promise.resolve([
            {
              id: '33333333-3333-4333-8333-333333333333',
              title: 'Teklif gönder',
              dueAt: taskDueAt,
              customer: { name: 'Acme' },
            },
          ]),
      },
      visit: {
        findMany: () =>
          Promise.resolve([
            {
              id: '44444444-4444-4444-8444-444444444444',
              title: 'Tanıtım görüşmesi',
              scheduledAt: visitScheduledAt,
              customer: { name: 'Acme' },
            },
          ]),
      },
      notification: {
        createMany: ({ data }: { data: Array<Record<string, unknown>> }) => {
          createdData = data;
          return Promise.resolve({ count: data.length });
        },
        updateMany: () => Promise.resolve({ count: 0 }),
        findMany: () => Promise.resolve([]),
      },
      $transaction: (operations: Array<Promise<unknown>>) =>
        Promise.all(operations),
    } as unknown as PrismaService;
    const service = new NotificationsService(prisma);

    const result = await service.list(principal, { limit: 10 });

    expect(result.data).toEqual([]);
    expect(createdData).toHaveLength(2);
    expect(createdData).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          organizationId: principal.organizationId,
          userId: principal.userId,
          type: 'TASK_OVERDUE',
          entityType: 'Task',
        }),
        expect.objectContaining({
          organizationId: principal.organizationId,
          userId: principal.userId,
          type: 'VISIT_UPCOMING',
          entityType: 'Visit',
        }),
      ]),
    );
  });

  it('marks only the current tenant users notification as read', async () => {
    let capturedWhere: unknown;
    const prisma = {
      notification: {
        updateMany: ({ where }: { where: unknown }) => {
          capturedWhere = where;
          return Promise.resolve({ count: 1 });
        },
        findUniqueOrThrow: () => Promise.resolve({ id: 'notification-id' }),
      },
    } as unknown as PrismaService;
    const service = new NotificationsService(prisma);

    await service.markRead(principal, '55555555-5555-4555-8555-555555555555');

    expect(capturedWhere).toEqual({
      id: '55555555-5555-4555-8555-555555555555',
      organizationId: principal.organizationId,
      userId: principal.userId,
    });
  });
});
