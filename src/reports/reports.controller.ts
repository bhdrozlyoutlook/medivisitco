import { Controller, Get, Query } from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { CurrentPrincipal } from '../common/auth/decorators/current-principal.decorator';
import { RequirePermissions } from '../common/auth/decorators/require-permissions.decorator';
import { ReportRangeDto } from './dto/report-range.dto';
import { ReportsService } from './reports.service';

@Controller('v1/reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('overview')
  @RequirePermissions('customers.read', 'visits.read')
  overview(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ReportRangeDto,
  ) {
    return this.reports.overview(principal, query);
  }
}
