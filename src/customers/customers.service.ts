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
