import { Controller, Get } from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { CurrentPrincipal } from '../common/auth/decorators/current-principal.decorator';

@Controller('v1/me')
export class MeController {
  @Get()
  getMe(@CurrentPrincipal() principal: AuthPrincipal): AuthPrincipal {
    return principal;
  }
}
