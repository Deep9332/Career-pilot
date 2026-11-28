import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_STORAGE_ROOT = path.resolve(__dirname, '../../storage/resumes');

export interface ResumeStorageAdapter {
  save(params: { userId: string; buffer: Buffer; extension: string }): Promise<string>;
  delete(storageKey: string): Promise<void>;
}

class LocalResumeStorageAdapter implements ResumeStorageAdapter {
  async save(params: { userId: string; buffer: Buffer; extension: string }): Promise<string> {
    const safeUserId = params.userId.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${crypto.randomUUID()}.${params.extension}`;
    const storageKey = `${safeUserId}/${fileName}`;
    const fullPath = path.resolve(LOCAL_STORAGE_ROOT, storageKey);

    if (!fullPath.startsWith(LOCAL_STORAGE_ROOT)) {
      throw new Error('Invalid storage path');
    }

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);
    return storageKey;
  }

  async delete(storageKey: string): Promise<void> {
    const fullPath = path.resolve(LOCAL_STORAGE_ROOT, storageKey);
    if (!fullPath.startsWith(LOCAL_STORAGE_ROOT)) {
      throw new Error('Invalid storage path');
    }
    try {
      await fs.unlink(fullPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }
}

/** Returns the configured private resume storage adapter (local disk in dev). */
export function getResumeStorage(): ResumeStorageAdapter {
  if (env.RESUME_STORAGE_DRIVER !== 'local') {
    console.warn(
      `RESUME_STORAGE_DRIVER=${env.RESUME_STORAGE_DRIVER} selected; falling back to local private disk until S3/R2 client is configured.`
    );
  }
  return new LocalResumeStorageAdapter();
}
