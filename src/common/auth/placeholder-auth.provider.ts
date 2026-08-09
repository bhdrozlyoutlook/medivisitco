import { Injectable, UnauthorizedException } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import type { AuthenticationProvider, ExternalIdentity } from './auth.types';

@Injectable()
export class PlaceholderAuthProvider implements AuthenticationProvider {
  authenticate(request: Request): Promise<ExternalIdentity> {
    const organizationId = request.header('x-organization-id');
    const userId = request.header('x-user-id');

    if (!organizationId || !userId) {
      throw new UnauthorizedException(
        'x-organization-id and x-user-id headers are required',
      );
    }
    if (!isUUID(organizationId) || !isUUID(userId)) {
      throw new UnauthorizedException('Authentication headers must be UUIDs');
    }

    return Promise.resolve({ organizationId, userId });
  }
}
