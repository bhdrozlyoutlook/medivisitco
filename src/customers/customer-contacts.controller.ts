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
import { CustomerContactsService } from './customer-contacts.service';
import { CreateCustomerContactDto } from './dto/create-customer-contact.dto';
import { ListCustomerContentDto } from './dto/list-customer-content.dto';
import { UpdateCustomerContactDto } from './dto/update-customer-contact.dto';

@Controller('v1/customers/:id/contacts')
export class CustomerContactsController {
  constructor(private readonly contacts: CustomerContactsService) {}

  @Get()
  @RequirePermissions('customers.read')
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Query() query: ListCustomerContentDto,
  ) {
    return this.contacts.list(principal, customerId, query);
  }

  @Post()
  @RequirePermissions('customers.write')
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Body() dto: CreateCustomerContactDto,
  ) {
    return this.contacts.create(principal, customerId, dto);
  }

  @Patch(':contactId')
  @RequirePermissions('customers.write')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Param('contactId', new ParseUUIDPipe()) contactId: string,
    @Body() dto: UpdateCustomerContactDto,
  ) {
    return this.contacts.update(principal, customerId, contactId, dto);
  }

  @Delete(':contactId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('customers.write')
  remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Param('contactId', new ParseUUIDPipe()) contactId: string,
  ) {
    return this.contacts.remove(principal, customerId, contactId);
  }
}
