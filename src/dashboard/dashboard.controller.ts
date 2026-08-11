import { Controller, Get } from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { CurrentPrincipal } from '../common/auth/decorators/current-principal.decorator';
import { RequirePermissions } from '../common/auth/decorators/require-permissions.decorator';
import { DashboardService } from './dashboard.service';

@Controller('v1/dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('overview')
  @RequirePermissions('customers.read', 'visits.read')
  overview(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.dashboard.overview(principal);
  }
}
