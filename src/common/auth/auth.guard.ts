import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../database/prisma.service';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';
import {
  AUTHENTICATION_PROVIDER,
  type AuthenticationProvider,
  type AuthPrincipal,
} from './auth.types';

type AuthenticatedRequest = Request & { principal?: AuthPrincipal };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUTHENTICATION_PROVIDER)
    private readonly authProvider: AuthenticationProvider,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const identity = await this.authProvider.authenticate(request);
    const user = await this.prisma.user.findFirst({
      where: {
        id: identity.userId,
        organizationId: identity.organizationId,
        isActive: true,
        deletedAt: null,
        organization: { deletedAt: null, status: 'ACTIVE' },
      },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('CRM user is not active in this tenant');
    }

    const activeRoles = user.userRoles
      .map(({ role }) => role)
      .filter((role) => role.deletedAt === null);
    request.principal = {
      organizationId: user.organizationId,
      userId: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: activeRoles.map((role) => role.name),
      permissions: [
        ...new Set(
          activeRoles.flatMap((role) =>
            role.rolePermissions.map(({ permission }) => permission.code),
          ),
        ),
      ],
    };
    return true;
  }
}
