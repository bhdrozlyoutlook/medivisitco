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
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { ListCustomersDto } from './dto/list-customers.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

@Controller('v1/customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @RequirePermissions('customers.read')
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListCustomersDto,
  ) {
    return this.customers.list(principal, query);
  }

  @Get(':id')
  @RequirePermissions('customers.read')
  get(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.customers.get(principal, id);
  }

  @Get(':id/profile')
  @RequirePermissions('customers.read', 'visits.read', 'tasks.read')
  getProfile(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.customers.getProfile(principal, id);
  }

  @Post()
  @Idempotent()
  @RequirePermissions('customers.write')
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: CreateCustomerDto,
  ) {
    return this.customers.create(principal, dto);
  }

  @Patch(':id')
  @RequirePermissions('customers.write')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customers.update(principal, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('customers.write')
  remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.customers.remove(principal, id);
  }
}
