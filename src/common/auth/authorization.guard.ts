import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthPrincipal } from './auth.types';
import { REQUIRED_PERMISSIONS_KEY } from './decorators/require-permissions.decorator';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required?.length) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { principal?: AuthPrincipal }>();
    const permissions = new Set(request.principal?.permissions ?? []);
    if (!required.every((permission) => permissions.has(permission))) {
      throw new ForbiddenException('Missing required CRM permission');
    }
    return true;
  }
}
