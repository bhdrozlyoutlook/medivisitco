import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import { decodeCursor, toCursorPage } from '../common/pagination/cursor';
import { ListAuditLogsDto } from './dto/list-audit-logs.dto';
import { UpdateOrganizationSettingsDto } from './dto/update-organization-settings.dto';

const organizationSelect = {
  id: true,
  slug: true,
  name: true,
  businessEmail: true,
  phone: true,
  address: true,
  timeZone: true,
  status: true,
  plan: true,
  userLimit: true,
  approvedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

function optionalText(value: string | null | undefined) {
  if (value === undefined) return undefined;
  return value?.trim() || null;
}

function assertTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat('tr-TR', { timeZone }).format();
  } catch {
    throw new BadRequestException('Invalid IANA time zone');
  }
}

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrganization(principal: AuthPrincipal) {
    const organization = await this.prisma.organization.findFirst({
      where: { id: principal.organizationId, deletedAt: null },
      select: organizationSelect,
    });
    if (!organization) throw new NotFoundException('Organization not found');
    return organization;
  }

  async updateOrganization(
    principal: AuthPrincipal,
    dto: UpdateOrganizationSettingsDto,
  ) {
    await this.getOrganization(principal);
    const timeZone = dto.timeZone?.trim();
    if (timeZone) assertTimeZone(timeZone);

    return this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.update({
        where: { id: principal.organizationId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.businessEmail !== undefined
            ? { businessEmail: optionalText(dto.businessEmail) }
            : {}),
          ...(dto.phone !== undefined
            ? { phone: optionalText(dto.phone) }
            : {}),
          ...(dto.address !== undefined
            ? { address: optionalText(dto.address) }
            : {}),
          ...(timeZone ? { timeZone } : {}),
        },
        select: organizationSelect,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'organization.settings_updated',
          entityType: 'Organization',
          entityId: principal.organizationId,
          metadata: { fields: Object.keys(dto) },
        },
      });
      return organization;
    });
  }

  async listAuditLogs(principal: AuthPrincipal, query: ListAuditLogsDto) {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) {
      const cursor = await this.prisma.auditLog.findFirst({
        where: { id: cursorId, organizationId: principal.organizationId },
        select: { id: true },
      });
      if (!cursor) throw new NotFoundException('Pagination cursor not found');
    }

    const rows = await this.prisma.auditLog.findMany({
      where: { organizationId: principal.organizationId },
      include: {
        actorUser: { select: { id: true, displayName: true, email: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }
}
