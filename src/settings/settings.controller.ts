import { Body, Controller, Get, Patch, Query } from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { CurrentPrincipal } from '../common/auth/decorators/current-principal.decorator';
import { RequirePermissions } from '../common/auth/decorators/require-permissions.decorator';
import { ListAuditLogsDto } from './dto/list-audit-logs.dto';
import { UpdateOrganizationSettingsDto } from './dto/update-organization-settings.dto';
import { SettingsService } from './settings.service';

@Controller('v1')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('settings/organization')
  @RequirePermissions('settings.manage')
  getOrganization(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.settings.getOrganization(principal);
  }

  @Patch('settings/organization')
  @RequirePermissions('settings.manage')
  updateOrganization(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: UpdateOrganizationSettingsDto,
  ) {
    return this.settings.updateOrganization(principal, dto);
  }

  @Get('audit-logs')
  @RequirePermissions('settings.manage')
  listAuditLogs(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListAuditLogsDto,
  ) {
    return this.settings.listAuditLogs(principal, query);
  }
}
