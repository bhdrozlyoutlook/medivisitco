import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { OrganizationStatus } from '@prisma/client';
import { Public } from '../common/auth/decorators/public.decorator';
import { CursorPaginationDto } from '../common/pagination/cursor-pagination.dto';
import { ListSignupRequestsDto } from './dto/list-signup-requests.dto';
import { RejectSignupRequestDto } from './dto/reject-signup-request.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { PlatformAdminGuard } from './platform-admin.guard';
import { PlatformService } from './platform.service';

@Public()
@UseGuards(PlatformAdminGuard)
@Controller('v1/platform')
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('signup-requests')
  listSignupRequests(@Query() query: ListSignupRequestsDto) {
    return this.platform.listSignupRequests(query);
  }

  @Post('signup-requests/:id/approve')
  approve(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.platform.approveSignupRequest(id);
  }

  @Post('signup-requests/:id/reject')
  reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RejectSignupRequestDto,
  ) {
    return this.platform.rejectSignupRequest(id, dto);
  }

  @Get('organizations')
  listOrganizations(@Query() query: CursorPaginationDto) {
    return this.platform.listOrganizations(query);
  }

  @Patch('organizations/:id')
  updateOrganization(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.platform.updateOrganization(id, dto);
  }

  @Post('organizations/:id/suspend')
  suspendOrganization(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.platform.setOrganizationStatus(
      id,
      OrganizationStatus.SUSPENDED,
    );
  }

  @Post('organizations/:id/activate')
  activateOrganization(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.platform.setOrganizationStatus(id, OrganizationStatus.ACTIVE);
  }
}
