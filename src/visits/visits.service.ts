import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Visit, VisitStatus } from '@prisma/client';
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

@Injectable()
export class VisitsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    principal: AuthPrincipal,
    query: ListVisitsDto,
  ): Promise<CursorPage<Visit>> {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) await this.assertCursor(principal.organizationId, cursorId);

    const rows = await this.prisma.visit.findMany({
      where: {
        organizationId: principal.organizationId,
        deletedAt: null,
        ...(query.customerId ? { customerId: query.customerId } : {}),
        ...(query.assignedUserId
          ? { assignedUserId: query.assignedUserId }
          : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async get(principal: AuthPrincipal, id: string): Promise<Visit> {
    const visit = await this.prisma.visit.findFirst({
      where: { id, organizationId: principal.organizationId, deletedAt: null },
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
    if (dto.customerId || dto.assignedUserId) {
      const current = await this.get(principal, id);
      await this.assertReferences(
        principal.organizationId,
        dto.customerId ?? current.customerId,
        dto.assignedUserId ?? current.assignedUserId ?? undefined,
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
    const result = await this.prisma.visit.updateMany({
      where: {
        id,
        organizationId: principal.organizationId,
        deletedAt: null,
        status: VisitStatus.IN_PROGRESS,
      },
      data: {
        status: VisitStatus.COMPLETED,
        completedAt: new Date(),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        updatedBy: principal.userId,
      },
    });
    if (result.count === 0)
      await this.throwActionError(principal, id, 'complete');
    return this.get(principal, id);
  }

  private async assertReferences(
    organizationId: string,
    customerId: string,
    assignedUserId?: string,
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
