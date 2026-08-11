import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import { decodeCursor, toCursorPage } from '../common/pagination/cursor';
import { CreateCustomerContactDto } from './dto/create-customer-contact.dto';
import { ListCustomerContentDto } from './dto/list-customer-content.dto';
import { UpdateCustomerContactDto } from './dto/update-customer-contact.dto';

const authorSelect = { id: true, displayName: true } as const;

function optionalText(value: string | null | undefined) {
  if (value === undefined) return undefined;
  return value?.trim() || null;
}

@Injectable()
export class CustomerContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    principal: AuthPrincipal,
    customerId: string,
    query: ListCustomerContentDto,
  ) {
    await this.assertCustomer(principal.organizationId, customerId);
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) {
      await this.assertContact(principal.organizationId, customerId, cursorId);
    }
    const rows = await this.prisma.customerContact.findMany({
      where: {
        organizationId: principal.organizationId,
        customerId,
        deletedAt: null,
      },
      include: { author: { select: authorSelect } },
      orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }, { id: 'asc' }],
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async create(
    principal: AuthPrincipal,
    customerId: string,
    dto: CreateCustomerContactDto,
  ) {
    await this.assertCustomer(principal.organizationId, customerId);
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Contact name cannot be empty');

    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.customerContact.count({
        where: {
          organizationId: principal.organizationId,
          customerId,
          deletedAt: null,
        },
      });
      const isPrimary = dto.isPrimary === true || existingCount === 0;
      if (isPrimary) {
        await tx.customerContact.updateMany({
          where: {
            organizationId: principal.organizationId,
            customerId,
            deletedAt: null,
            isPrimary: true,
          },
          data: { isPrimary: false, updatedBy: principal.userId },
        });
      }
      const contact = await tx.customerContact.create({
        data: {
          organizationId: principal.organizationId,
          customerId,
          name,
          title: optionalText(dto.title),
          department: optionalText(dto.department),
          email: optionalText(dto.email)?.toLowerCase() ?? null,
          phone: optionalText(dto.phone),
          notes: optionalText(dto.notes),
          isPrimary,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        },
        include: { author: { select: authorSelect } },
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'customer_contact.created',
          entityType: 'CustomerContact',
          entityId: contact.id,
          metadata: { customerId, isPrimary },
        },
      });
      return contact;
    });
  }

  async update(
    principal: AuthPrincipal,
    customerId: string,
    contactId: string,
    dto: UpdateCustomerContactDto,
  ) {
    await this.assertContact(principal.organizationId, customerId, contactId);
    const name = dto.name?.trim();
    if (dto.name !== undefined && !name) {
      throw new BadRequestException('Contact name cannot be empty');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary === true) {
        await tx.customerContact.updateMany({
          where: {
            organizationId: principal.organizationId,
            customerId,
            deletedAt: null,
            isPrimary: true,
            NOT: { id: contactId },
          },
          data: { isPrimary: false, updatedBy: principal.userId },
        });
      }
      const contact = await tx.customerContact.update({
        where: {
          organizationId_id: {
            organizationId: principal.organizationId,
            id: contactId,
          },
        },
        data: {
          ...(name ? { name } : {}),
          ...(dto.title !== undefined
            ? { title: optionalText(dto.title) }
            : {}),
          ...(dto.department !== undefined
            ? { department: optionalText(dto.department) }
            : {}),
          ...(dto.email !== undefined
            ? { email: optionalText(dto.email)?.toLowerCase() ?? null }
            : {}),
          ...(dto.phone !== undefined
            ? { phone: optionalText(dto.phone) }
            : {}),
          ...(dto.notes !== undefined
            ? { notes: optionalText(dto.notes) }
            : {}),
          ...(dto.isPrimary !== undefined ? { isPrimary: dto.isPrimary } : {}),
          updatedBy: principal.userId,
        },
        include: { author: { select: authorSelect } },
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'customer_contact.updated',
          entityType: 'CustomerContact',
          entityId: contactId,
          metadata: { customerId, fields: Object.keys(dto) },
        },
      });
      return contact;
    });
  }

  async remove(
    principal: AuthPrincipal,
    customerId: string,
    contactId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const contact = await tx.customerContact.findFirst({
        where: {
          id: contactId,
          organizationId: principal.organizationId,
          customerId,
          deletedAt: null,
        },
        select: { id: true, isPrimary: true },
      });
      if (!contact) throw new NotFoundException('Customer contact not found');
      await tx.customerContact.update({
        where: {
          organizationId_id: {
            organizationId: principal.organizationId,
            id: contactId,
          },
        },
        data: {
          deletedAt: new Date(),
          isPrimary: false,
          updatedBy: principal.userId,
        },
      });
      if (contact.isPrimary) {
        const replacement = await tx.customerContact.findFirst({
          where: {
            organizationId: principal.organizationId,
            customerId,
            deletedAt: null,
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: { id: true },
        });
        if (replacement) {
          await tx.customerContact.update({
            where: {
              organizationId_id: {
                organizationId: principal.organizationId,
                id: replacement.id,
              },
            },
            data: { isPrimary: true, updatedBy: principal.userId },
          });
        }
      }
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'customer_contact.deleted',
          entityType: 'CustomerContact',
          entityId: contactId,
          metadata: { customerId },
        },
      });
    });
  }

  private async assertCustomer(organizationId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  private async assertContact(
    organizationId: string,
    customerId: string,
    contactId: string,
  ) {
    const contact = await this.prisma.customerContact.findFirst({
      where: {
        id: contactId,
        organizationId,
        customerId,
        deletedAt: null,
      },
      include: { author: { select: authorSelect } },
    });
    if (!contact) throw new NotFoundException('Customer contact not found');
    return contact;
  }
}
