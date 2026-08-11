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
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@Controller('v1/tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  @RequirePermissions('tasks.read')
  list(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Query() query: ListTasksDto,
  ) {
    return this.tasks.list(principal, query);
  }

  @Get(':id')
  @RequirePermissions('tasks.read')
  get(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.tasks.get(principal, id);
  }

  @Post()
  @Idempotent()
  @RequirePermissions('tasks.write')
  create(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() dto: CreateTaskDto,
  ) {
    return this.tasks.create(principal, dto);
  }

  @Patch(':id')
  @RequirePermissions('tasks.write')
  update(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasks.update(principal, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('tasks.write')
  remove(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.tasks.remove(principal, id);
  }

  @Post(':id/complete')
  @Idempotent()
  @RequirePermissions('tasks.write')
  complete(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.tasks.complete(principal, id);
  }

  @Post(':id/reopen')
  @Idempotent()
  @RequirePermissions('tasks.write')
  reopen(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.tasks.reopen(principal, id);
  }
}
