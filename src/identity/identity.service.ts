import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import { decodeCursor, toCursorPage } from '../common/pagination/cursor';
import { CreateRoleDto } from './dto/create-role.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersDto } from './dto/list-users.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const PERMISSION_CATALOGUE = [
  { code: 'customers.read', description: 'Müşterileri görüntüleme' },
  { code: 'customers.write', description: 'Müşterileri yönetme' },
  { code: 'visits.read', description: 'Ziyaretleri görüntüleme' },
  { code: 'visits.write', description: 'Ziyaretleri yönetme' },
  { code: 'tasks.read', description: 'Görevleri görüntüleme' },
  { code: 'tasks.write', description: 'Görevleri yönetme' },
  { code: 'users.read', description: 'Kullanıcıları görüntüleme' },
  { code: 'users.write', description: 'Kullanıcıları yönetme' },
  { code: 'settings.manage', description: 'Firma ayarlarını yönetme' },
] as const;

const userInclude = {
  userRoles: {
    include: {
      role: { select: { id: true, name: true, deletedAt: true } },
    },
  },
} as const;

const roleInclude = {
  rolePermissions: {
    include: {
      permission: { select: { id: true, code: true, description: true } },
    },
  },
  _count: { select: { userRoles: true } },
} as const;

@Injectable()
export class IdentityService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(principal: AuthPrincipal, query: ListUsersDto) {
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) {
      const cursor = await this.prisma.user.findFirst({
        where: {
          id: cursorId,
          organizationId: principal.organizationId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!cursor) throw new NotFoundException('Pagination cursor not found');
    }

    const rows = await this.prisma.user.findMany({
      where: {
        organizationId: principal.organizationId,
        deletedAt: null,
        ...(query.q
          ? {
              OR: [
                {
                  displayName: {
                    contains: query.q,
                    mode: 'insensitive' as const,
                  },
                },
                {
                  email: {
                    contains: query.q,
                    mode: 'insensitive' as const,
                  },
                },
              ],
            }
          : {}),
      },
      include: userInclude,
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async createUser(principal: AuthPrincipal, dto: CreateUserDto) {
    const [organization, userCount] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({
        where: { id: principal.organizationId },
        select: { userLimit: true },
      }),
      this.prisma.user.count({
        where: { organizationId: principal.organizationId, deletedAt: null },
      }),
    ]);
    if (userCount >= organization.userLimit) {
      throw new ConflictException('Organization user limit has been reached');
    }
    const roleIds = await this.validateRoleIds(
      principal.organizationId,
      dto.roleIds ?? [],
    );

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          organizationId: principal.organizationId,
          email: dto.email.trim().toLowerCase(),
          displayName: dto.displayName.trim(),
          isActive: dto.isActive ?? false,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        },
      });
      if (roleIds.length) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({
            organizationId: principal.organizationId,
            userId: user.id,
            roleId,
            createdBy: principal.userId,
          })),
        });
      }
      const created = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: userInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'user.created',
          entityType: 'User',
          entityId: user.id,
          metadata: { roleIds, isActive: user.isActive },
        },
      });
      return created;
    });
  }

  async updateUser(principal: AuthPrincipal, id: string, dto: UpdateUserDto) {
    await this.requireUser(principal.organizationId, id);
    if (id === principal.userId && dto.isActive === false) {
      throw new ConflictException('You cannot deactivate your own account');
    }
    const roleIds = dto.roleIds
      ? await this.validateRoleIds(principal.organizationId, dto.roleIds)
      : undefined;

    return this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: {
          organizationId_id: { organizationId: principal.organizationId, id },
        },
        data: {
          ...(dto.email ? { email: dto.email.trim().toLowerCase() } : {}),
          ...(dto.displayName ? { displayName: dto.displayName.trim() } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          updatedBy: principal.userId,
        },
      });
      if (roleIds) {
        await tx.userRole.deleteMany({
          where: { organizationId: principal.organizationId, userId: id },
        });
        if (roleIds.length) {
          await tx.userRole.createMany({
            data: roleIds.map((roleId) => ({
              organizationId: principal.organizationId,
              userId: id,
              roleId,
              createdBy: principal.userId,
            })),
          });
        }
      }
      const updated = await tx.user.findUniqueOrThrow({
        where: { id },
        include: userInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'user.updated',
          entityType: 'User',
          entityId: id,
          metadata: { fields: Object.keys(dto) },
        },
      });
      return updated;
    });
  }

  async removeUser(principal: AuthPrincipal, id: string): Promise<void> {
    if (id === principal.userId) {
      throw new ConflictException('You cannot delete your own account');
    }
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.user.updateMany({
        where: {
          id,
          organizationId: principal.organizationId,
          deletedAt: null,
        },
        data: {
          isActive: false,
          deletedAt: new Date(),
          updatedBy: principal.userId,
        },
      });
      if (result.count === 0) throw new NotFoundException('User not found');
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'user.deleted',
          entityType: 'User',
          entityId: id,
        },
      });
    });
  }

  async listRoles(principal: AuthPrincipal) {
    const [roles, permissions] = await Promise.all([
      this.prisma.role.findMany({
        where: { organizationId: principal.organizationId, deletedAt: null },
        include: roleInclude,
        orderBy: { name: 'asc' },
      }),
      this.prisma.permission.findMany({
        where: { code: { in: PERMISSION_CATALOGUE.map(({ code }) => code) } },
        orderBy: { code: 'asc' },
      }),
    ]);
    return { data: roles, permissions };
  }

  async createRole(principal: AuthPrincipal, dto: CreateRoleDto) {
    const permissions = await this.resolvePermissions(dto.permissionCodes);
    return this.prisma.$transaction(async (tx) => {
      const role = await tx.role.create({
        data: {
          organizationId: principal.organizationId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        },
      });
      if (permissions.length) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({
            organizationId: principal.organizationId,
            roleId: role.id,
            permissionId: permission.id,
            createdBy: principal.userId,
          })),
        });
      }
      const created = await tx.role.findUniqueOrThrow({
        where: { id: role.id },
        include: roleInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'role.created',
          entityType: 'Role',
          entityId: role.id,
          metadata: {
            permissionCodes: permissions.map(({ code }) => code),
          },
        },
      });
      return created;
    });
  }

  async updateRole(principal: AuthPrincipal, id: string, dto: UpdateRoleDto) {
    const role = await this.prisma.role.findFirst({
      where: { id, organizationId: principal.organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!role) throw new NotFoundException('Role not found');
    const permissions = dto.permissionCodes
      ? await this.resolvePermissions(dto.permissionCodes)
      : undefined;

    return this.prisma.$transaction(async (tx) => {
      await tx.role.update({
        where: {
          organizationId_id: { organizationId: principal.organizationId, id },
        },
        data: {
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() || null }
            : {}),
          updatedBy: principal.userId,
        },
      });
      if (permissions) {
        await tx.rolePermission.deleteMany({
          where: { organizationId: principal.organizationId, roleId: id },
        });
        if (permissions.length) {
          await tx.rolePermission.createMany({
            data: permissions.map((permission) => ({
              organizationId: principal.organizationId,
              roleId: id,
              permissionId: permission.id,
              createdBy: principal.userId,
            })),
          });
        }
      }
      const updated = await tx.role.findUniqueOrThrow({
        where: { id },
        include: roleInclude,
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'role.updated',
          entityType: 'Role',
          entityId: id,
          metadata: { fields: Object.keys(dto) },
        },
      });
      return updated;
    });
  }

  private async requireUser(organizationId: string, id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');
  }

  private async validateRoleIds(organizationId: string, roleIds: string[]) {
    const uniqueIds = [...new Set(roleIds)];
    if (!uniqueIds.length) return uniqueIds;
    const roles = await this.prisma.role.findMany({
      where: { id: { in: uniqueIds }, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (roles.length !== uniqueIds.length) {
      throw new UnprocessableEntityException(
        'One or more roles do not exist in this tenant',
      );
    }
    return uniqueIds;
  }

  private async resolvePermissions(permissionCodes: string[]) {
    const uniqueCodes = [...new Set(permissionCodes)];
    const allowed = new Set<string>(
      PERMISSION_CATALOGUE.map(({ code }) => code),
    );
    if (uniqueCodes.some((code) => !allowed.has(code))) {
      throw new UnprocessableEntityException('Unknown permission code');
    }
    return Promise.all(
      uniqueCodes.map((code) => {
        const item = PERMISSION_CATALOGUE.find((entry) => entry.code === code)!;
        return this.prisma.permission.upsert({
          where: { code },
          update: { description: item.description },
          create: { code, description: item.description },
        });
      }),
    );
  }
}
