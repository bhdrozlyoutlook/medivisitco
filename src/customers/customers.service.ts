import { Injectable, NotFoundException } from '@nestjs/common';
import type { Customer } from '@prisma/client';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import {
  decodeCursor,
  toCursorPage,
  type CursorPage,
} from '../common/pagination/cursor';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { ListCustomersDto } from './dto/list-customers.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    principal: AuthPrincipal,
    query: ListCustomersDto,
  ): Promise<CursorPage<Customer>> {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) await this.assertCursor(principal.organizationId, cursorId);

    const rows = await this.prisma.customer.findMany({
      where: {
        organizationId: principal.organizationId,
        deletedAt: null,
        ...(query.q
          ? {
              OR: [
                { name: { contains: query.q, mode: 'insensitive' as const } },
                { email: { contains: query.q, mode: 'insensitive' as const } },
                { phone: { contains: query.q } },
              ],
            }
          : {}),
      },
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async get(principal: AuthPrincipal, id: string): Promise<Customer> {
    const customer = await this.prisma.customer.findFirst({
      where: { id, organizationId: principal.organizationId, deletedAt: null },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async getProfile(principal: AuthPrincipal, id: string) {
    const customer = await this.get(principal, id);
    const baseWhere = {
      organizationId: principal.organizationId,
      customerId: id,
      deletedAt: null,
    } as const;
    const [
      visits,
      tasks,
      notes,
      attachments,
      contacts,
      team,
      visitCount,
      completedVisitCount,
      openTaskCount,
      completedTaskCount,
      noteCount,
      attachmentCount,
      contactCount,
    ] = await Promise.all([
      this.prisma.visit.findMany({
        where: baseWhere,
        include: {
          assignedUser: { select: { id: true, displayName: true } },
        },
        orderBy: [
          { scheduledAt: { sort: 'desc', nulls: 'last' } },
          { createdAt: 'desc' },
        ],
        take: 50,
      }),
      this.prisma.task.findMany({
        where: baseWhere,
        include: {
          assignedUser: { select: { id: true, displayName: true } },
          visit: { select: { id: true, title: true, scheduledAt: true } },
        },
        orderBy: [
          { status: 'asc' },
          { dueAt: { sort: 'asc', nulls: 'last' } },
          { createdAt: 'desc' },
        ],
        take: 50,
      }),
      this.prisma.customerNote.findMany({
        where: baseWhere,
        include: {
          author: { select: { id: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.customerAttachment.findMany({
        where: baseWhere,
        include: {
          author: { select: { id: true, displayName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.customerContact.findMany({
        where: baseWhere,
        orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }, { id: 'asc' }],
        take: 50,
      }),
      this.prisma.user.findMany({
        where: {
          organizationId: principal.organizationId,
          deletedAt: null,
          isActive: true,
        },
        select: { id: true, displayName: true, email: true },
        orderBy: { displayName: 'asc' },
      }),
      this.prisma.visit.count({ where: baseWhere }),
      this.prisma.visit.count({
        where: { ...baseWhere, status: 'COMPLETED' },
      }),
      this.prisma.task.count({
        where: { ...baseWhere, status: 'OPEN' },
      }),
      this.prisma.task.count({
        where: { ...baseWhere, status: 'COMPLETED' },
      }),
      this.prisma.customerNote.count({ where: baseWhere }),
      this.prisma.customerAttachment.count({ where: baseWhere }),
      this.prisma.customerContact.count({ where: baseWhere }),
    ]);

    return {
      customer,
      stats: {
        visitCount,
        completedVisitCount,
        openTaskCount,
        completedTaskCount,
        noteCount,
        attachmentCount,
        contactCount,
      },
      visits,
      tasks,
      notes,
      attachments: attachments.map((attachment) => ({
        ...attachment,
        sizeBytes: Number(attachment.sizeBytes),
      })),
      contacts,
      team,
    };
  }

  create(principal: AuthPrincipal, dto: CreateCustomerDto): Promise<Customer> {
    return this.prisma.customer.create({
      data: {
        ...dto,
        name: dto.name.trim(),
        organizationId: principal.organizationId,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      },
    });
  }

  async update(
    principal: AuthPrincipal,
    id: string,
    dto: UpdateCustomerDto,
  ): Promise<Customer> {
    await this.get(principal, id);
    return this.prisma.customer.update({
      where: {
        organizationId_id: { organizationId: principal.organizationId, id },
      },
      data: {
        ...dto,
        ...(dto.name ? { name: dto.name.trim() } : {}),
        updatedBy: principal.userId,
      },
    });
  }

  async remove(principal: AuthPrincipal, id: string): Promise<void> {
    const result = await this.prisma.customer.updateMany({
      where: { id, organizationId: principal.organizationId, deletedAt: null },
      data: {
        deletedAt: new Date(),
        updatedBy: principal.userId,
      },
    });
    if (result.count === 0) throw new NotFoundException('Customer not found');
  }

  private async assertCursor(
    organizationId: string,
    id: string,
  ): Promise<void> {
    const cursor = await this.prisma.customer.findFirst({
      where: { id, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!cursor) throw new NotFoundException('Pagination cursor not found');
  }
}
