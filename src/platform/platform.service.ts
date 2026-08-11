import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OrganizationStatus,
  Prisma,
  SignupRequestStatus,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../common/database/prisma.service';
import { decodeCursor, toCursorPage } from '../common/pagination/cursor';
import { CursorPaginationDto } from '../common/pagination/cursor-pagination.dto';
import { ListSignupRequestsDto } from './dto/list-signup-requests.dto';
import { RejectSignupRequestDto } from './dto/reject-signup-request.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';

const PLATFORM_ACTOR = 'platform-admin';
const ADMIN_PERMISSIONS = [
  ['customers.read', 'Müşterileri görüntüleme'],
  ['customers.write', 'Müşterileri yönetme'],
  ['visits.read', 'Ziyaretleri görüntüleme'],
  ['visits.write', 'Ziyaretleri yönetme'],
  ['tasks.read', 'Görevleri görüntüleme'],
  ['tasks.write', 'Görevleri yönetme'],
  ['users.read', 'Kullanıcıları görüntüleme'],
  ['users.write', 'Kullanıcıları yönetme'],
  ['settings.manage', 'Firma ayarlarını yönetme'],
] as const;

@Injectable()
export class PlatformService {
  constructor(private readonly prisma: PrismaService) {}

  async listSignupRequests(query: ListSignupRequestsDto) {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) {
      const cursor = await this.prisma.signupRequest.findUnique({
        where: { id: cursorId },
        select: { id: true },
      });
      if (!cursor) throw new NotFoundException('Pagination cursor not found');
    }

    const rows = await this.prisma.signupRequest.findMany({
      where: query.status ? { status: query.status } : undefined,
      include: {
        organization: {
          select: { id: true, slug: true, name: true, status: true },
        },
      },
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async listOrganizations(query: CursorPaginationDto) {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) {
      const cursor = await this.prisma.organization.findUnique({
        where: { id: cursorId },
        select: { id: true },
      });
      if (!cursor) throw new NotFoundException('Pagination cursor not found');
    }

    const rows = await this.prisma.organization.findMany({
      where: { deletedAt: null },
      include: {
        _count: { select: { users: true, customers: true, visits: true } },
      },
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  approveSignupRequest(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.signupRequest.findUnique({ where: { id } });
      if (!request) throw new NotFoundException('Signup request not found');
      if (request.status !== SignupRequestStatus.PENDING) {
        throw new ConflictException('Signup request has already been reviewed');
      }

      const claimed = await tx.signupRequest.updateMany({
        where: { id, status: SignupRequestStatus.PENDING },
        data: {
          status: SignupRequestStatus.APPROVED,
          reviewedAt: new Date(),
          reviewedBy: PLATFORM_ACTOR,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('Signup request has already been reviewed');
      }

      const slug = await this.createAvailableSlug(tx, request.companyName);
      const organization = await tx.organization.create({
        data: {
          slug,
          name: request.companyName,
          status: OrganizationStatus.ACTIVE,
          approvedAt: new Date(),
          approvedBy: PLATFORM_ACTOR,
          userLimit: Math.max(request.estimatedUserCount ?? 10, 1),
        },
      });
      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          email: request.email,
          displayName: request.contactName,
          isActive: false,
        },
      });
      const role = await tx.role.create({
        data: {
          organizationId: organization.id,
          name: 'Admin',
          description: 'Firma yöneticisi',
        },
      });

      const permissions = await Promise.all(
        ADMIN_PERMISSIONS.map(([code, description]) =>
          tx.permission.upsert({
            where: { code },
            update: { description },
            create: { code, description },
          }),
        ),
      );
      await tx.rolePermission.createMany({
        data: permissions.map((permission) => ({
          organizationId: organization.id,
          roleId: role.id,
          permissionId: permission.id,
        })),
      });
      await tx.userRole.create({
        data: {
          organizationId: organization.id,
          userId: user.id,
          roleId: role.id,
        },
      });
      const approved = await tx.signupRequest.update({
        where: { id },
        data: { organizationId: organization.id },
        include: { organization: true },
      });
      await tx.platformAuditLog.create({
        data: {
          actor: PLATFORM_ACTOR,
          action: 'signup_request.approved',
          targetType: 'SignupRequest',
          targetId: id,
          metadata: { organizationId: organization.id, ownerUserId: user.id },
        },
      });
      return approved;
    });
  }

  async rejectSignupRequest(id: string, dto: RejectSignupRequestDto) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.signupRequest.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!request) throw new NotFoundException('Signup request not found');

      const claimed = await tx.signupRequest.updateMany({
        where: { id, status: SignupRequestStatus.PENDING },
        data: {
          status: SignupRequestStatus.REJECTED,
          adminNote: dto.adminNote?.trim() || null,
          reviewedAt: new Date(),
          reviewedBy: PLATFORM_ACTOR,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictException('Signup request has already been reviewed');
      }
      await tx.platformAuditLog.create({
        data: {
          actor: PLATFORM_ACTOR,
          action: 'signup_request.rejected',
          targetType: 'SignupRequest',
          targetId: id,
          metadata: dto.adminNote ? { note: dto.adminNote } : Prisma.JsonNull,
        },
      });
      return tx.signupRequest.findUniqueOrThrow({ where: { id } });
    });
  }

  async updateOrganization(id: string, dto: UpdateOrganizationDto) {
    await this.requireOrganization(id);
    return this.prisma.organization.update({
      where: { id },
      data: {
        ...(dto.plan ? { plan: dto.plan.trim().toUpperCase() } : {}),
        ...(dto.userLimit ? { userLimit: dto.userLimit } : {}),
      },
    });
  }

  async setOrganizationStatus(id: string, status: OrganizationStatus) {
    await this.requireOrganization(id);
    const organization = await this.prisma.organization.update({
      where: { id },
      data: {
        status,
        suspendedAt:
          status === OrganizationStatus.SUSPENDED ? new Date() : null,
      },
    });
    await this.prisma.platformAuditLog.create({
      data: {
        actor: PLATFORM_ACTOR,
        action: `organization.${status.toLowerCase()}`,
        targetType: 'Organization',
        targetId: id,
        metadata: { status },
      },
    });
    return organization;
  }

  private async requireOrganization(id: string) {
    const organization = await this.prisma.organization.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');
  }

  private async createAvailableSlug(
    tx: Prisma.TransactionClient,
    companyName: string,
  ): Promise<string> {
    const base =
      companyName
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 65) || 'firma';

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const slug = `${base}-${randomBytes(3).toString('hex')}`;
      const exists = await tx.organization.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (!exists) return slug;
    }
    throw new ConflictException('Could not allocate organization slug');
  }
}
