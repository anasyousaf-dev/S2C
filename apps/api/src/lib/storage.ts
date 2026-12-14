import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';

export interface StorageDriver {
  saveBuffer(relativePath: string, buffer: Buffer): Promise<string>;
  readBuffer(relativePath: string): Promise<Buffer>;
  exists(relativePath: string): Promise<boolean>;
  getPublicUrl(relativePath: string): string;
}

export class LocalDiskStorage implements StorageDriver {
  private baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
  }

  private resolveSafe(relativePath: string): string {
    const cleaned = relativePath.replace(/^\/+/, '');
    const full = path.resolve(this.baseDir, cleaned);
    if (!full.startsWith(path.resolve(this.baseDir))) {
      throw new Error('Invalid storage path');
    }
    return full;
  }

  async saveBuffer(relativePath: string, buffer: Buffer): Promise<string> {
    const full = this.resolveSafe(relativePath);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, buffer);
    return relativePath.replace(/^\/+/, '');
  }

  async readBuffer(relativePath: string): Promise<Buffer> {
    const full = this.resolveSafe(relativePath);
    return fs.readFile(full);
  }

  async exists(relativePath: string): Promise<boolean> {
    try {
      await fs.access(this.resolveSafe(relativePath));
      return true;
    } catch {
      return false;
    }
  }

  getPublicUrl(relativePath: string): string {
    const cleaned = relativePath.replace(/^\/+/, '');
    return `${config.publicApiUrl}/uploads/${cleaned}`;
  }
}

class S3StorageStub implements StorageDriver {
  private fail(): never {
    throw new Error(
      'S3 storage driver selected, but S3_BUCKET / S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY are not configured.',
    );
  }
  async saveBuffer(): Promise<string> {
    return this.fail();
  }
  async readBuffer(): Promise<Buffer> {
    return this.fail();
  }
  async exists(): Promise<boolean> {
    return this.fail();
  }
  getPublicUrl(): string {
    return this.fail();
  }
}

export function createStorage(): StorageDriver {
  if (config.storageDriver === 's3') {
    if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
      return new S3StorageStub();
    }
    return new S3StorageStub();
  }
  return new LocalDiskStorage(config.uploadDir);
}

export const storage: StorageDriver = createStorage();
