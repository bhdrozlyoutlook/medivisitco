import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { AuthPrincipal } from '../common/auth/auth.types';
import { PrismaService } from '../common/database/prisma.service';
import { FILE_STORAGE, type FileStorage } from '../common/storage/file-storage';
import { decodeCursor, toCursorPage } from '../common/pagination/cursor';
import { CreateCustomerNoteDto } from './dto/create-customer-note.dto';
import { ListCustomerContentDto } from './dto/list-customer-content.dto';
import { UpdateCustomerNoteDto } from './dto/update-customer-note.dto';

export const CUSTOMER_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

const allowedMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export type UploadedCustomerFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

const authorSelect = { id: true, displayName: true } as const;

@Injectable()
export class CustomerContentService {
  private readonly logger = new Logger(CustomerContentService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async listNotes(
    principal: AuthPrincipal,
    customerId: string,
    query: ListCustomerContentDto,
  ) {
    await this.assertCustomer(principal.organizationId, customerId);
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) {
      await this.assertNote(principal.organizationId, customerId, cursorId);
    }
    const rows = await this.prisma.customerNote.findMany({
      where: {
        organizationId: principal.organizationId,
        customerId,
        deletedAt: null,
      },
      include: { author: { select: authorSelect } },
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    return toCursorPage(rows, query.limit);
  }

  async createNote(
    principal: AuthPrincipal,
    customerId: string,
    dto: CreateCustomerNoteDto,
  ) {
    await this.assertCustomer(principal.organizationId, customerId);
    const body = dto.body.trim();
    if (!body) throw new BadRequestException('Note body cannot be empty');
    return this.prisma.$transaction(async (tx) => {
      const note = await tx.customerNote.create({
        data: {
          organizationId: principal.organizationId,
          customerId,
          body,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        },
        include: { author: { select: authorSelect } },
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'customer_note.created',
          entityType: 'CustomerNote',
          entityId: note.id,
          metadata: { customerId },
        },
      });
      return note;
    });
  }

  async updateNote(
    principal: AuthPrincipal,
    customerId: string,
    noteId: string,
    dto: UpdateCustomerNoteDto,
  ) {
    await this.assertNote(principal.organizationId, customerId, noteId);
    const body = dto.body?.trim();
    if (!body) throw new BadRequestException('Note body cannot be empty');
    return this.prisma.$transaction(async (tx) => {
      const note = await tx.customerNote.update({
        where: {
          organizationId_id: {
            organizationId: principal.organizationId,
            id: noteId,
          },
        },
        data: { body, updatedBy: principal.userId },
        include: { author: { select: authorSelect } },
      });
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'customer_note.updated',
          entityType: 'CustomerNote',
          entityId: noteId,
          metadata: { customerId },
        },
      });
      return note;
    });
  }

  async removeNote(
    principal: AuthPrincipal,
    customerId: string,
    noteId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.customerNote.updateMany({
        where: {
          id: noteId,
          organizationId: principal.organizationId,
          customerId,
          deletedAt: null,
        },
        data: { deletedAt: new Date(), updatedBy: principal.userId },
      });
      if (!result.count) throw new NotFoundException('Customer note not found');
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'customer_note.deleted',
          entityType: 'CustomerNote',
          entityId: noteId,
          metadata: { customerId },
        },
      });
    });
  }

  async listAttachments(
    principal: AuthPrincipal,
    customerId: string,
    query: ListCustomerContentDto,
  ) {
    await this.assertCustomer(principal.organizationId, customerId);
    const cursorId = decodeCursor(query.cursor);
    if (cursorId) {
      await this.assertAttachment(
        principal.organizationId,
        customerId,
        cursorId,
      );
    }
    const rows = await this.prisma.customerAttachment.findMany({
      where: {
        organizationId: principal.organizationId,
        customerId,
        deletedAt: null,
      },
      include: { author: { select: authorSelect } },
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
    });
    const page = toCursorPage(rows, query.limit);
    return {
      ...page,
      data: page.data.map((row) => this.serializeAttachment(row)),
    };
  }

  async uploadAttachment(
    principal: AuthPrincipal,
    customerId: string,
    file?: UploadedCustomerFile,
  ) {
    await this.assertCustomer(principal.organizationId, customerId);
    this.validateFile(file);
    const originalName = this.cleanFileName(file.originalname);
    const storageKey = await this.storage.save({
      organizationId: principal.organizationId,
      customerId,
      buffer: file.buffer,
    });
    try {
      const attachment = await this.prisma.$transaction(async (tx) => {
        const created = await tx.customerAttachment.create({
          data: {
            organizationId: principal.organizationId,
            customerId,
            storageProvider: this.storage.providerName,
            storageKey,
            originalName,
            mimeType: file.mimetype,
            sizeBytes: BigInt(file.size),
            createdBy: principal.userId,
            updatedBy: principal.userId,
          },
          include: { author: { select: authorSelect } },
        });
        await tx.auditLog.create({
          data: {
            organizationId: principal.organizationId,
            actorUserId: principal.userId,
            action: 'customer_attachment.created',
            entityType: 'CustomerAttachment',
            entityId: created.id,
            metadata: {
              customerId,
              mimeType: file.mimetype,
              sizeBytes: file.size,
            },
          },
        });
        return created;
      });
      return this.serializeAttachment(attachment);
    } catch (error) {
      await this.storage.remove(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async downloadAttachment(
    principal: AuthPrincipal,
    customerId: string,
    attachmentId: string,
  ) {
    const attachment = await this.assertAttachment(
      principal.organizationId,
      customerId,
      attachmentId,
    );
    const buffer = await this.storage.read(attachment.storageKey);
    return { attachment: this.serializeAttachment(attachment), buffer };
  }

  async removeAttachment(
    principal: AuthPrincipal,
    customerId: string,
    attachmentId: string,
  ): Promise<void> {
    const attachment = await this.assertAttachment(
      principal.organizationId,
      customerId,
      attachmentId,
    );
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.customerAttachment.updateMany({
        where: {
          id: attachmentId,
          organizationId: principal.organizationId,
          customerId,
          deletedAt: null,
        },
        data: { deletedAt: new Date(), updatedBy: principal.userId },
      });
      if (!result.count) throw new NotFoundException('Attachment not found');
      await tx.auditLog.create({
        data: {
          organizationId: principal.organizationId,
          actorUserId: principal.userId,
          action: 'customer_attachment.deleted',
          entityType: 'CustomerAttachment',
          entityId: attachmentId,
          metadata: { customerId },
        },
      });
    });
    await this.storage.remove(attachment.storageKey).catch((error: unknown) => {
      this.logger.warn(`Could not remove attachment content: ${String(error)}`);
    });
  }

  private validateFile(
    file?: UploadedCustomerFile,
  ): asserts file is UploadedCustomerFile {
    if (!file?.buffer?.length)
      throw new BadRequestException('File is required');
    if (file.size > CUSTOMER_ATTACHMENT_MAX_BYTES) {
      throw new BadRequestException('File cannot be larger than 10 MB');
    }
    if (!allowedMimeTypes.has(file.mimetype)) {
      throw new UnsupportedMediaTypeException('File type is not supported');
    }
  }

  private cleanFileName(value: string) {
    const unsafeName = (
      value.normalize('NFC').split(/[\\/]/).pop() ?? ''
    ).trim();
    const name = [...unsafeName]
      .filter((character) => {
        const code = character.charCodeAt(0);
        return code >= 32 && code !== 127;
      })
      .join('');
    if (!name) throw new BadRequestException('File name is invalid');
    return name.slice(0, 255);
  }

  private async assertCustomer(organizationId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  private async assertNote(
    organizationId: string,
    customerId: string,
    noteId: string,
  ) {
    const note = await this.prisma.customerNote.findFirst({
      where: { id: noteId, organizationId, customerId, deletedAt: null },
      include: { author: { select: authorSelect } },
    });
    if (!note) throw new NotFoundException('Customer note not found');
    return note;
  }

  private async assertAttachment(
    organizationId: string,
    customerId: string,
    attachmentId: string,
  ) {
    const attachment = await this.prisma.customerAttachment.findFirst({
      where: {
        id: attachmentId,
        organizationId,
        customerId,
        deletedAt: null,
      },
      include: { author: { select: authorSelect } },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    return attachment;
  }

  private serializeAttachment<T extends { sizeBytes: bigint }>(attachment: T) {
    return { ...attachment, sizeBytes: Number(attachment.sizeBytes) };
  }
}
