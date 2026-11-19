import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve, join } from 'node:path';
import { env } from '../../config/env.js';

const uploadDir = resolve(env.UPLOAD_DIR);

export async function saveFile(buffer) {
  await mkdir(uploadDir, { recursive: true });

  // Store files under generated keys and keep display names in the database.
  const key = randomUUID();
  await writeFile(join(uploadDir, key), buffer, { flag: 'wx' });

  return key;
}
function filePath(key) {
  if (!/^[0-9a-f-]{36}$/i.test(key))
    throw new Error('Invalid storage key');

  return join(uploadDir, key);
}

export const readStoredFile = key => readFile(filePath(key));

export const removeStoredFile = key => unlink(filePath(key));