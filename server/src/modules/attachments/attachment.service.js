import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import AdmZip from 'adm-zip';
import { prisma } from '../../config/database.js';
import { saveFile, removeStoredFile } from './storage.service.js';

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

function getFileType(file) {
  const ext = extname(file.originalname).toLowerCase();
  const b = file.buffer;

  if (ext === '.pdf' && b.subarray(0, 5).toString() === '%PDF-')
    return 'application/pdf';

  if (ext === '.doc' && b.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1')
    return 'application/msword';

  if (ext === '.docx' && b.subarray(0, 4).toString('hex') === '504b0304') {
    try {
      const zip = new AdmZip(b);
      const entries = zip.getEntries().map(entry => entry.entryName);
      if (entries.includes('word/document.xml') && entries.includes('[Content_Types].xml'))
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    } catch {
      return null;
    }
  }

  return null;
}

export async function upload(publicationId, userId, file) {
  const publication = await prisma.publication.findFirst({
    where: { id: publicationId, ownerId: userId }
  });

  if (!publication) fail('Publication not found', 404);

  if (!['DRAFT', 'CHANGES_REQUESTED'].includes(publication.status))
    fail('Publication cannot be modified', 403);

  if (!file) fail('Please select a file');

  const mimeType = getFileType(file);
  if (!mimeType) fail('Invalid file type. Only PDF, DOC and DOCX are allowed');

  const storageKey = await saveFile(file.buffer);

  try {
    return await prisma.attachment.create({
      data: {
        publicationId,
        fileName: file.originalname,
        storageKey,
        mimeType,
        size: file.size,
        sha256: createHash('sha256').update(file.buffer).digest('hex')
      }
    });
  } catch (error) {
    await removeStoredFile(storageKey).catch(console.error);
    throw error;
  }
}