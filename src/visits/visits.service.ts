import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, Visit, VisitStatus } from '@prisma/client';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import {
  decodeCursor,
  toCursorPage,
  type CursorPage,
} from '../common/pagination/cursor';
import { CompleteVisitDto } from './dto/complete-visit.dto';
import { CreateVisitDto } from './dto/create-visit.dto';
import { ListVisitsDto } from './dto/list-visits.dto';
import { UpdateVisitDto } from './dto/update-visit.dto';
import { UpdateVisitResultDto } from './dto/update-visit-result.dto';

const visitDetailInclude = {
  customer: {
    select: { id: true, name: true, email: true, phone: true, address: true },
  },
  assignedUser: { select: { id: true, displayName: true, email: true } },
  tasks: {
    where: { deletedAt: null },
    include: {
      assignedUser: { select: { id: true, displayName: true } },
    },
    orderBy: [{ status: 'asc' as const }, { dueAt: 'asc' as const }],
  },
} satisfies Prisma.VisitInclude;

@Injectable()
export class VisitsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    principal: AuthPrincipal,
    query: ListVisitsDto,
  ): Promise<CursorPage<VisitListItem>> {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) await this.assertCursor(principal.organizationId, cursorId);
    if (query.from && query.to && new Date(query.from) >= new Date(query.to)) {
      throw new BadRequestException('from must be earlier than to');
    }

    const rows = await this.prisma.visit.findMany({
      where: {
        organizationId: principal.organizationId,
        deletedAt: null,
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(query.assignedUserId
          ? { assignedUserId: query.assignedUserId }
          : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.from || query.to
          ? {
              scheduledAt: {
                ...(query.from ? { gte: new Date(query.from) } : {}),
                ...(query.to ? { lt: new Date(query.to) } : {}),
              },
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, displayName: true } },
      },
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async get(principal: AuthPrincipal, id: string) {
    const visit = await this.prisma.visit.findFirst({
      where: { id, organizationId: principal.organizationId, deletedAt: null },
      include: visitDetailInclude,
    });
    if (!visit) throw new NotFoundException('Visit not found');
    return visit;
  }

  async create(principal: AuthPrincipal, dto: CreateVisitDto): Promise<Visit> {
    await this.assertReferences(
      principal.organizationId,
      dto.customerId,
      dto.assignedUserId,
    );
    return this.prisma.visit.create({
      data: {
        organizationId: principal.organizationId,
        customerId: dto.customerId,
        assignedUserId: dto.assignedUserId,
        title: dto.title.trim(),
        notes: dto.notes,
        scheduledAt: dto.scheduledAt,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      },
    });
  }

  async update(
    principal: AuthPrincipal,
    id: string,
    dto: UpdateVisitDto,
  ): Promise<Visit> {
    await this.get(principal, id);
    if (dto.customerId || dto.assignedUserId !== undefined) {
      const current = await this.get(principal, id);
      await this.assertReferences(
        principal.organizationId,
        dto.customerId ?? current.customerId,
        (dto.assignedUserId === undefined
          ? current.assignedUserId
          : dto.assignedUserId) ?? undefined,
      );
    }
    return this.prisma.visit.update({
      where: {
        organizationId_id: { organizationId: principal.organizationId, id },
      },
      data: {
        customerId: dto.customerId,
        assignedUserId: dto.assignedUserId,
        title: dto.title?.trim(),
        notes: dto.notes,
        scheduledAt: dto.scheduledAt,
        updatedBy: principal.userId,
      },
    });
  }

  async remove(principal: AuthPrincipal, id: string): Promise<void> {
    const result = await this.prisma.visit.updateMany({
      where: { id, organizationId: principal.organizationId, deletedAt: null },
      data: { deletedAt: new Date(), updatedBy: principal.userId },
    });
    if (result.count === 0) throw new NotFoundException('Visit not found');
  }

  async start(principal: AuthPrincipal, id: string): Promise<Visit> {
    const now = new Date();
    const result = await this.prisma.visit.updateMany({
      where: {
        id,
        organizationId: principal.organizationId,
        deletedAt: null,
        status: VisitStatus.PLANNED,
      },
      data: {
        status: VisitStatus.IN_PROGRESS,
        startedAt: now,
        updatedBy: principal.userId,
      },
    });
    if (result.count === 0) await this.throwActionError(principal, id, 'start');
    return this.get(principal, id);
  }

  async complete(
    principal: AuthPrincipal,
    id: string,
    dto: CompleteVisitDto,
  ): Promise<Visit> {
    const visit = await this.get(principal, id);
    if (visit.status !== VisitStatus.IN_PROGRESS) {
      throw new ConflictException(
        `Cannot complete a visit with status ${visit.status}`,
      );
    }
    if (
      dto.createFollowUpTask &&
      (!dto.nextAction?.trim() || !dto.followUpAt)
    ) {
      throw new BadRequestException(
        'nextAction and followUpAt are required for a follow-up task',
      );
    }
    if (dto.followUpAssignedUserId) {
      await this.assertReferences(
        principal.organizationId,
        visit.customerId,
        dto.followUpAssignedUserId,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.visit.updateMany({
        where: {
          id,
          organizationId: principal.organizationId,
          deletedAt: null,
          status: VisitStatus.IN_PROGRESS,
        },
        data: {
          status: VisitStatus.COMPLETED,
          completedAt: new Date(),
          ...(dto.notes !== undefined
            ? { notes: dto.notes.trim() || null }
            : {}),
          ...(dto.outcome !== undefined ? { outcome: dto.outcome } : {}),
          ...(dto.resultSummary !== undefined
            ? { resultSummary: dto.resultSummary?.trim() || null }
            : {}),
          ...(dto.nextAction !== undefined
            ? { nextAction: dto.nextAction?.trim() || null }
            : {}),
          ...(dto.followUpAt !== undefined
            ? { followUpAt: dto.followUpAt }
            : {}),
          updatedBy: principal.userId,
        },
      });
      if (result.count === 0) {
        throw new ConflictException('Visit was already completed');
      }

      let followUpTaskId: string | null = null;
      if (dto.createFollowUpTask && dto.nextAction && dto.followUpAt) {
        const task = await tx.task.create({
          data: {
            organizationId: principal.organizationId,
            customerId: visit.customerId,
            visitId: id,
            assignedUserId: dto.followUpAssignedUserId ?? visit.assignedUserId,
            title: dto.nextAction.trim(),
            description: 'Ziyaret sonucundan oluşturulan takip görevi',
            dueAt: dto.followUpAt,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          },
        });
        followUpTaskId = task.id;
      }
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'visit.completed',
          entityType: 'Visit',
          entityId: id,
          metadata: {
            outcome: dto.outcome ?? null,
            followUpTaskId,
          },
        },
      });
      return tx.visit.findUniqueOrThrow({
        where: { id },
        include: visitDetailInclude,
      });
    });
  }

  async updateResult(
    principal: AuthPrincipal,
    id: string,
    dto: UpdateVisitResultDto,
  ) {
    const visit = await this.get(principal, id);
    if (visit.status !== VisitStatus.COMPLETED) {
      throw new ConflictException('Only completed visit results can be edited');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.visit.update({
        where: {
          organizationId_id: { organizationId: principal.organizationId, id },
        },
        data: {
          ...(dto.outcome !== undefined ? { outcome: dto.outcome } : {}),
          ...(dto.resultSummary !== undefined
            ? { resultSummary: dto.resultSummary?.trim() || null }
            : {}),
          ...(dto.nextAction !== undefined
            ? { nextAction: dto.nextAction?.trim() || null }
            : {}),
          ...(dto.followUpAt !== undefined
            ? { followUpAt: dto.followUpAt }
            : {}),
          updatedBy: principal.userId,
        },
        include: visitDetailInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'visit.result_updated',
          entityType: 'Visit',
          entityId: id,
          metadata: { fields: Object.keys(dto) },
        },
      });
      return updated;
    });
  }

  private async assertReferences(
    organizationId: string,
    customerId: string,
    assignedUserId?: string | null,
  ): Promise<void> {
    const [customer, user] = await Promise.all([
      this.prisma.customer.findFirst({
        where: { id: customerId, organizationId, deletedAt: null },
        select: { id: true },
      }),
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
        : Promise.resolve({ id: '' }),
    ]);
    if (!customer) {
      throw new UnprocessableEntityException(
        'Customer does not exist in this tenant',
      );
    }
    if (assignedUserId && !user) {
      throw new UnprocessableEntityException(
        'Assigned user does not exist in this tenant',
      );
    }
  }

  private async throwActionError(
    principal: AuthPrincipal,
    id: string,
    action: 'start' | 'complete',
  ): Promise<never> {
    const visit = await this.get(principal, id);
    throw new ConflictException(
      `Cannot ${action} a visit with status ${visit.status}`,
    );
  }

  private async assertCursor(
    organizationId: string,
    id: string,
  ): Promise<void> {
    const cursor = await this.prisma.visit.findFirst({
      where: { id, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!cursor) throw new NotFoundException('Pagination cursor not found');
  }
}

type VisitListItem = Prisma.VisitGetPayload<{
  include: {
    customer: { select: { id: true; name: true } };
    assignedUser: { select: { id: true; displayName: true } };
  };
}>;
