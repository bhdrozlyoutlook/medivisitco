export const FILE_STORAGE = Symbol('FILE_STORAGE');

export type SaveFileInput = {
  organizationId: string;
  customerId: string;
  buffer: Buffer;
};

export interface FileStorage {
  readonly providerName: string;
  save(input: SaveFileInput): Promise<string>;
  read(storageKey: string): Promise<Buffer>;
  remove(storageKey: string): Promise<void>;
}
