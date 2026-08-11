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
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { CurrentPrincipal } from '../common/auth/decorators/current-principal.decorator';
import { RequirePermissions } from '../common/auth/decorators/require-permissions.decorator';
import {
  CustomerContentService,
  CUSTOMER_ATTACHMENT_MAX_BYTES,
  type UploadedCustomerFile,
} from './customer-content.service';
import { CreateCustomerNoteDto } from './dto/create-customer-note.dto';
import { ListCustomerContentDto } from './dto/list-customer-content.dto';
import { UpdateCustomerNoteDto } from './dto/update-customer-note.dto';

@Controller('v1/customers/:id')
export class CustomerContentController {
  constructor(private readonly content: CustomerContentService) {}

  @Get('notes')
  @RequirePermissions('customers.read')
  listNotes(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Query() query: ListCustomerContentDto,
  ) {
    return this.content.listNotes(principal, customerId, query);
  }

  @Post('notes')
  @RequirePermissions('customers.write')
  createNote(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Body() dto: CreateCustomerNoteDto,
  ) {
    return this.content.createNote(principal, customerId, dto);
  }

  @Patch('notes/:noteId')
  @RequirePermissions('customers.write')
  updateNote(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Param('noteId', new ParseUUIDPipe()) noteId: string,
    @Body() dto: UpdateCustomerNoteDto,
  ) {
    return this.content.updateNote(principal, customerId, noteId, dto);
  }

  @Delete('notes/:noteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('customers.write')
  removeNote(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Param('noteId', new ParseUUIDPipe()) noteId: string,
  ) {
    return this.content.removeNote(principal, customerId, noteId);
  }

  @Get('attachments')
  @RequirePermissions('customers.read')
  listAttachments(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Query() query: ListCustomerContentDto,
  ) {
    return this.content.listAttachments(principal, customerId, query);
  }

  @Post('attachments')
  @RequirePermissions('customers.write')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { files: 1, fileSize: CUSTOMER_ATTACHMENT_MAX_BYTES },
    }),
  )
  uploadAttachment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @UploadedFile() file?: UploadedCustomerFile,
  ) {
    return this.content.uploadAttachment(principal, customerId, file);
  }

  @Get('attachments/:attachmentId/content')
  @RequirePermissions('customers.read')
  async downloadAttachment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Param('attachmentId', new ParseUUIDPipe()) attachmentId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { attachment, buffer } = await this.content.downloadAttachment(
      principal,
      customerId,
      attachmentId,
    );
    const inline =
      attachment.mimeType.startsWith('image/') ||
      attachment.mimeType === 'application/pdf';
    response.set({
      'Content-Type': attachment.mimeType,
      'Content-Length': String(buffer.length),
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(buffer);
  }

  @Delete('attachments/:attachmentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('customers.write')
  removeAttachment(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id', new ParseUUIDPipe()) customerId: string,
    @Param('attachmentId', new ParseUUIDPipe()) attachmentId: string,
  ) {
    return this.content.removeAttachment(principal, customerId, attachmentId);
  }
}
