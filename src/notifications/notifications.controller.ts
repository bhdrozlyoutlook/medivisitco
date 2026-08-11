import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { CurrentPrincipal } from '../common/auth/decorators/current-principal.decorator';
import { RequirePermissions } from '../common/auth/decorators/require-permissions.decorator';
import { ListNotificationsDto } from './dto/list-notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('v1/notifications')
@RequirePermissions('tasks.read')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListNotificationsDto,
  ) {
    return this.notifications.list(principal, query);
  }

  @Get('unread-count')
  unreadCount(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.notifications.unreadCount(principal);
  }

  @Post('read-all')
  markAllRead(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.notifications.markAllRead(principal);
  }

  @Post(':id/read')
  markRead(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.notifications.markRead(principal, id);
  }
}
