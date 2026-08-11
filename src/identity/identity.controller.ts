import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { CurrentPrincipal } from '../common/auth/decorators/current-principal.decorator';
import { RequirePermissions } from '../common/auth/decorators/require-permissions.decorator';
import { Idempotent } from '../common/idempotency/idempotent.decorator';
import { CreateRoleDto } from './dto/create-role.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersDto } from './dto/list-users.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { IdentityService } from './identity.service';

@Controller('v1')
export class IdentityController {
  constructor(private readonly identity: IdentityService) {}

  @Get('users')
  @RequirePermissions('users.read')
  listUsers(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListUsersDto,
  ) {
    return this.identity.listUsers(principal, query);
  }

  @Post('users')
  @Idempotent()
  @RequirePermissions('users.write')
  createUser(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: CreateUserDto,
  ) {
    return this.identity.createUser(principal, dto);
  }

  @Patch('users/:id')
  @RequirePermissions('users.write')
  updateUser(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.identity.updateUser(principal, id, dto);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('users.write')
  removeUser(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.identity.removeUser(principal, id);
  }

  @Get('roles')
  @RequirePermissions('users.read')
  listRoles(@CurrentPrincipal() principal: AuthPrincipal) {
    return this.identity.listRoles(principal);
  }

  @Post('roles')
  @Idempotent()
  @RequirePermissions('settings.manage')
  createRole(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: CreateRoleDto,
  ) {
    return this.identity.createRole(principal, dto);
  }

  @Patch('roles/:id')
  @RequirePermissions('settings.manage')
  updateRole(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.identity.updateRole(principal, id, dto);
  }
}
