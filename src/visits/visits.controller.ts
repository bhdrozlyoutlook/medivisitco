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
import { CompleteVisitDto } from './dto/complete-visit.dto';
import { CreateVisitDto } from './dto/create-visit.dto';
import { ListVisitsDto } from './dto/list-visits.dto';
import { UpdateVisitDto } from './dto/update-visit.dto';
import { UpdateVisitResultDto } from './dto/update-visit-result.dto';
import { VisitsService } from './visits.service';

@Controller('v1/visits')
export class VisitsController {
  constructor(private readonly visits: VisitsService) {}

  @Get()
  @RequirePermissions('visits.read')
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListVisitsDto,
  ) {
    return this.visits.list(principal, query);
  }

  @Get(':id')
  @RequirePermissions('visits.read')
  get(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.visits.get(principal, id);
  }

  @Post()
  @Idempotent()
  @RequirePermissions('visits.write')
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: CreateVisitDto,
  ) {
    return this.visits.create(principal, dto);
  }

  @Patch(':id')
  @RequirePermissions('visits.write')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateVisitDto,
  ) {
    return this.visits.update(principal, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('visits.write')
  remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.visits.remove(principal, id);
  }

  @Post(':id/start')
  @Idempotent()
  @RequirePermissions('visits.write')
  start(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.visits.start(principal, id);
  }

  @Post(':id/complete')
  @Idempotent()
  @RequirePermissions('visits.write')
  complete(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CompleteVisitDto,
  ) {
    return this.visits.complete(principal, id, dto);
  }

  @Patch(':id/result')
  @RequirePermissions('visits.write')
  updateResult(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateVisitResultDto,
  ) {
    return this.visits.updateResult(principal, id, dto);
  }
}
