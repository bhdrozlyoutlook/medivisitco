import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { TaskStatus } from '@prisma/client';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import { decodeCursor, toCursorPage } from '../common/pagination/cursor';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

const taskInclude = {
  customer: { select: { id: true, name: true } },
  visit: { select: { id: true, title: true, scheduledAt: true } },
  assignedUser: { select: { id: true, displayName: true } },
} as const;

function optionalText(value: string | null | undefined) {
  if (value === undefined) return undefined;
  return value?.trim() || null;
}

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(principal: AuthPrincipal, query: ListTasksDto) {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) await this.assertCursor(principal.organizationId, cursorId);

    const rows = await this.prisma.task.findMany({
      where: {
        organizationId: principal.organizationId,
        deletedAt: null,
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(query.assignedUserId
          ? { assignedUserId: query.assignedUserId }
          : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      include: taskInclude,
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async get(principal: AuthPrincipal, id: string) {
    const task = await this.prisma.task.findFirst({
      where: { id, organizationId: principal.organizationId, deletedAt: null },
      include: taskInclude,
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async create(principal: AuthPrincipal, dto: CreateTaskDto) {
    await this.assertReferences(
      principal.organizationId,
      dto.customerId,
      dto.visitId,
      dto.assignedUserId,
    );
    return this.prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          organizationId: principal.organizationId,
          customerId: dto.customerId,
          visitId: dto.visitId,
          assignedUserId: dto.assignedUserId,
          title: dto.title.trim(),
          description: optionalText(dto.description),
          dueAt: dto.dueAt,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        },
        include: taskInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'task.created',
          entityType: 'Task',
          entityId: task.id,
          metadata: { customerId: dto.customerId },
        },
      });
      return task;
    });
  }

  async update(principal: AuthPrincipal, id: string, dto: UpdateTaskDto) {
    const current = await this.get(principal, id);
    const customerId = dto.customerId ?? current.customerId;
    const visitId = dto.visitId === undefined ? current.visitId : dto.visitId;
    const assignedUserId =
      dto.assignedUserId === undefined
        ? current.assignedUserId
        : dto.assignedUserId;
    await this.assertReferences(
      principal.organizationId,
      customerId,
      visitId,
      assignedUserId,
    );

    return this.prisma.$transaction(async (tx) => {
      const task = await tx.task.update({
        where: {
          organizationId_id: { organizationId: principal.organizationId, id },
        },
        data: {
          ...(dto.customerId ? { customerId: dto.customerId } : {}),
          ...(dto.visitId !== undefined ? { visitId: dto.visitId } : {}),
          ...(dto.assignedUserId !== undefined
            ? { assignedUserId: dto.assignedUserId }
            : {}),
          ...(dto.title ? { title: dto.title.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: optionalText(dto.description) }
            : {}),
          ...(dto.dueAt !== undefined ? { dueAt: dto.dueAt } : {}),
          updatedBy: principal.userId,
        },
        include: taskInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'task.updated',
          entityType: 'Task',
          entityId: id,
          metadata: { fields: Object.keys(dto) },
        },
      });
      return task;
    });
  }

  async remove(principal: AuthPrincipal, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.task.updateMany({
        where: {
          id,
          organizationId: principal.organizationId,
          deletedAt: null,
        },
        data: { deletedAt: new Date(), updatedBy: principal.userId },
      });
      if (result.count === 0) throw new NotFoundException('Task not found');
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'task.deleted',
          entityType: 'Task',
          entityId: id,
        },
      });
    });
  }

  complete(principal: AuthPrincipal, id: string) {
    return this.changeStatus(principal, id, TaskStatus.COMPLETED);
  }

  reopen(principal: AuthPrincipal, id: string) {
    return this.changeStatus(principal, id, TaskStatus.OPEN);
  }

  private async changeStatus(
    principal: AuthPrincipal,
    id: string,
    status: TaskStatus,
  ) {
    const expected =
      status === TaskStatus.COMPLETED ? TaskStatus.OPEN : TaskStatus.COMPLETED;
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.task.updateMany({
        where: {
          id,
          organizationId: principal.organizationId,
          deletedAt: null,
          status: expected,
        },
        data: {
          status,
          completedAt: status === TaskStatus.COMPLETED ? new Date() : null,
          updatedBy: principal.userId,
        },
      });
      if (result.count === 0) {
        const existing = await tx.task.findFirst({
          where: {
            id,
            organizationId: principal.organizationId,
            deletedAt: null,
          },
          select: { status: true },
        });
        if (!existing) throw new NotFoundException('Task not found');
        throw new ConflictException(
          `Task already has status ${existing.status}`,
        );
      }
      const task = await tx.task.findUniqueOrThrow({
        where: { id },
        include: taskInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action:
            status === TaskStatus.COMPLETED
              ? 'task.completed'
              : 'task.reopened',
          entityType: 'Task',
          entityId: id,
        },
      });
      return task;
    });
  }

  private async assertReferences(
    organizationId: string,
    customerId: string,
    visitId?: string | null,
    assignedUserId?: string | null,
  ) {
    const [customer, visit, user] = await Promise.all([
      this.prisma.customer.findFirst({
        where: { id: customerId, organizationId, deletedAt: null },
        select: { id: true },
      }),
      visitId
        ? this.prisma.visit.findFirst({
            where: { id: visitId, organizationId, deletedAt: null },
            select: { id: true, customerId: true },
          })
        : Promise.resolve(null),
      assignedUserId
        ? this.prisma.user.findFirst({
            where: {
              id: assignedUserId,
              organizationId,
              deletedAt: null,
              isActive: true,
            },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);
    if (!customer) {
      throw new UnprocessableEntityException(
        'Customer does not exist in this tenant',
      );
    }
    if (visitId && (!visit || visit.customerId !== customerId)) {
      throw new UnprocessableEntityException(
        'Visit must belong to the selected customer and tenant',
      );
    }
    if (assignedUserId && !user) {
      throw new UnprocessableEntityException(
        'Assigned user does not exist in this tenant',
      );
    }
  }

  private async assertCursor(organizationId: string, id: string) {
    const cursor = await this.prisma.task.findFirst({
      where: { id, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!cursor) throw new NotFoundException('Pagination cursor not found');
  }
}
