import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import { decodeCursor, toCursorPage } from '../common/pagination/cursor';
import { ListNotificationsDto } from './dto/list-notifications.dto';

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
const taskReminderTypes = [
  NotificationType.TASK_DUE,
  NotificationType.TASK_OVERDUE,
];

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(principal: AuthPrincipal, query: ListNotificationsDto) {
    await this.refreshReminders(principal);
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) await this.assertCursor(principal, cursorId);
    const rows = await this.prisma.notification.findMany({
      where: {
        organizationId: principal.organizationId,
        userId: principal.userId,
        ...(query.unreadOnly ? { readAt: null } : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async unreadCount(principal: AuthPrincipal) {
    await this.refreshReminders(principal);
    const count = await this.prisma.notification.count({
      where: {
        organizationId: principal.organizationId,
        userId: principal.userId,
        readAt: null,
      },
    });
    return { count };
  }

  async markRead(principal: AuthPrincipal, id: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        id,
        organizationId: principal.organizationId,
        userId: principal.userId,
      },
      data: { readAt: new Date() },
    });
    if (result.count === 0)
      throw new NotFoundException('Notification not found');
    return this.prisma.notification.findUniqueOrThrow({ where: { id } });
  }

  async markAllRead(principal: AuthPrincipal) {
    const result = await this.prisma.notification.updateMany({
      where: {
        organizationId: principal.organizationId,
        userId: principal.userId,
        readAt: null,
      },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  private async refreshReminders(principal: AuthPrincipal) {
    const now = new Date();
    const reminderEnd = new Date(now.getTime() + REMINDER_WINDOW_MS);
    const [tasks, visits] = await Promise.all([
      this.prisma.task.findMany({
        where: {
          organizationId: principal.organizationId,
          deletedAt: null,
          status: 'OPEN',
          dueAt: { not: null, lte: reminderEnd },
          OR: [{ assignedUserId: principal.userId }, { assignedUserId: null }],
        },
        select: {
          id: true,
          title: true,
          dueAt: true,
          customer: { select: { name: true } },
        },
      }),
      this.prisma.visit.findMany({
        where: {
          organizationId: principal.organizationId,
          deletedAt: null,
          status: 'PLANNED',
          scheduledAt: { gte: now, lte: reminderEnd },
          OR: [{ assignedUserId: principal.userId }, { assignedUserId: null }],
        },
        select: {
          id: true,
          title: true,
          scheduledAt: true,
          customer: { select: { name: true } },
        },
      }),
    ]);

    const taskNotifications: Prisma.NotificationCreateManyInput[] = tasks.map(
      (task) => {
        const dueAt = task.dueAt as Date;
        const overdue = dueAt < now;
        const type = overdue
          ? NotificationType.TASK_OVERDUE
          : NotificationType.TASK_DUE;
        return {
          organizationId: principal.organizationId,
          userId: principal.userId,
          key: `task:${task.id}:${dueAt.toISOString()}:${type}`,
          type,
          title: overdue ? 'Görev gecikti' : 'Görev zamanı yaklaşıyor',
          message: `${task.customer.name} · ${task.title}`,
          targetUrl: '/app/tasks',
          entityType: 'Task',
          entityId: task.id,
          scheduledFor: dueAt,
        };
      },
    );
    const visitNotifications: Prisma.NotificationCreateManyInput[] = visits.map(
      (visit) => {
        const scheduledAt = visit.scheduledAt as Date;
        return {
          organizationId: principal.organizationId,
          userId: principal.userId,
          key: `visit:${visit.id}:${scheduledAt.toISOString()}:upcoming`,
          type: NotificationType.VISIT_UPCOMING,
          title: 'Yaklaşan ziyaret',
          message: `${visit.customer.name} · ${visit.title}`,
          targetUrl: `/app/visits/${visit.id}`,
          entityType: 'Visit',
          entityId: visit.id,
          scheduledFor: scheduledAt,
        };
      },
    );
    const activeTaskKeys = taskNotifications.map(
      (notification) => notification.key,
    );
    const activeVisitKeys = visitNotifications.map(
      (notification) => notification.key,
    );
    const notifications = [...taskNotifications, ...visitNotifications];

    await this.prisma.$transaction([
      ...(notifications.length
        ? [
            this.prisma.notification.createMany({
              data: notifications,
              skipDuplicates: true,
            }),
          ]
        : []),
      this.prisma.notification.updateMany({
        where: {
          organizationId: principal.organizationId,
          userId: principal.userId,
          readAt: null,
          type: { in: taskReminderTypes },
          ...(activeTaskKeys.length ? { key: { notIn: activeTaskKeys } } : {}),
        },
        data: { readAt: now },
      }),
      this.prisma.notification.updateMany({
        where: {
          organizationId: principal.organizationId,
          userId: principal.userId,
          readAt: null,
          type: NotificationType.VISIT_UPCOMING,
          ...(activeVisitKeys.length
            ? { key: { notIn: activeVisitKeys } }
            : {}),
        },
        data: { readAt: now },
      }),
    ]);
  }

  private async assertCursor(principal: AuthPrincipal, id: string) {
    const cursor = await this.prisma.notification.findFirst({
      where: {
        id,
        organizationId: principal.organizationId,
        userId: principal.userId,
      },
      select: { id: true },
    });
    if (!cursor) throw new NotFoundException('Pagination cursor not found');
  }
}
