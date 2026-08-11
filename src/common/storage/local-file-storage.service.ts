import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import type { FileStorage, SaveFileInput } from './file-storage';

@Injectable()
export class LocalFileStorageService implements FileStorage {
  readonly providerName = 'local';
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(
      config.get<string>('CUSTOMER_FILE_STORAGE_PATH') ??
        resolve(process.cwd(), 'uploads'),
    );
  }

  async save(input: SaveFileInput): Promise<string> {
    const storageKey = `${input.organizationId}/${input.customerId}/${randomUUID()}`;
    const path = this.safePath(storageKey);
    await mkdir(resolve(path, '..'), { recursive: true });
    await writeFile(path, input.buffer, { flag: 'wx' });
    return storageKey;
  }

  async read(storageKey: string): Promise<Buffer> {
    try {
      return await readFile(this.safePath(storageKey));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundException('Attachment content not found');
      }
      throw error;
    }
  }

  async remove(storageKey: string): Promise<void> {
    await rm(this.safePath(storageKey), { force: true });
  }

  private safePath(storageKey: string): string {
    const path = resolve(this.root, storageKey);
    if (!path.startsWith(`${this.root}${sep}`)) {
      throw new Error('Invalid storage key');
    }
    return path;
  }
}
