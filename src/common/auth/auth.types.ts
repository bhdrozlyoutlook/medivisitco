import type { Request } from 'express';

export type ExternalIdentity = {
  organizationId: string;
  userId: string;
};

export type AuthPrincipal = {
  organizationId: string;
  userId: string;
  email: string;
  displayName: string;
  roles: string[];
  permissions: string[];
};

export interface AuthenticationProvider {
  authenticate(request: Request): Promise<ExternalIdentity>;
}

export const AUTHENTICATION_PROVIDER = Symbol('AUTHENTICATION_PROVIDER');
