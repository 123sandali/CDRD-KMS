import { createHash } from 'node:crypto';
import { getFileType } from './fileValidation.js';
import { attachmentSelect, documentTypes, imageTypes } from './attachment.types.js';
import { canSeeAttachment, isSupportingAttachment } from './attachment.policy.js';
import { prisma } from '../../config/database.js';
import { saveFile, readStoredFile, removeStoredFile } from './storage.service.js';
import {
  canAssessPublication
} from '../assessments/assessment.policy.js';
import {
  canReadPublished,
  canDownloadPublished
} from '../publications/publication.policy.js';

const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

// Check ownership and status before doing upload work.
async function requireEditablePublication(publicationId, userId) {
  const publication = await prisma.publication.findFirst({
    where: { id: publicationId, ownerId: userId }
  });

  if (!publication) fail('Publication not found', 404);

  if (!['DRAFT', 'CHANGES_REQUESTED'].includes(publication.status))
    fail('Publication cannot be modified', 403);
}

async function saveAttachment(publicationId, userId, fields, action) {
  return prisma.$transaction(async tx => {
    // Lock the draft while adding the attachment so submission cannot race this write.
    const [locked] = await tx.$queryRaw`
      SELECT status FROM Publication
      WHERE id = ${publicationId} AND ownerId = ${userId}
      FOR UPDATE
    `;
    if (!locked || !['DRAFT', 'CHANGES_REQUESTED'].includes(locked.status)) {
      fail('The publication changed and can no longer accept attachments.', 409);
    }
    // Replacing the main paper is atomic; retain the old file for the existing audit trail.
    if (fields.isMainPaper) {
      await tx.attachment.updateMany({
        where: { publicationId, isMainPaper: true, isSuperseded: false },
        data: { isSuperseded: true }
      });
    }
    const attachment = await tx.attachment.create({
      data: { publicationId, ...fields },
      select: attachmentSelect
    });
    await tx.auditEvent.create({
      data: { userId, action, details: { publicationId, attachmentId: attachment.id } }
    });
    return attachment;
  });
}

export async function upload(publicationId, userId, file, { kind, title, visibility = 'ALL' } = {}) {
  await requireEditablePublication(publicationId, userId);

  if (!file) fail('Please select a file');

  const mimeType = getFileType(file);
  if (!mimeType) fail('Select a valid PDF, DOC, DOCX, TXT, ODT, XLSX, CSV, PPTX, JPG, PNG, or WebP file. Text files must use UTF-8. Macro-enabled packages are not supported.');
  if (file.originalname.length > 191) fail('Rename the file to use 191 characters or fewer.');

  // Older clients still upload their PDF/Word file as the main paper.
  kind ??= documentTypes.includes(mimeType) ? 'MAIN' : 'SUPPORTING';
  if (kind === 'MAIN' && visibility !== 'ALL') fail('Supporting-file visibility cannot be applied to the main paper.');
  if (kind === 'MAIN' && !documentTypes.includes(mimeType)) fail('The main paper must be a PDF or Word document.');
  if (kind === 'IMAGE' && !imageTypes.includes(mimeType)) fail('Select a JPG, PNG or WebP image.');
  if (['SUPPORTING', 'IMAGE'].includes(kind) && !title) fail('Enter a title for the supporting document or image.');

  const storageKey = await saveFile(file.buffer);

  try {
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');
    return await saveAttachment(publicationId, userId, {
      fileName: file.originalname, title: title || null, isMainPaper: kind === 'MAIN',
      storageKey, mimeType, size: file.size, sha256, visibility
    }, 'ATTACHMENT_UPLOADED');
  } catch (error) {
    // The database rollback cannot remove the file already written to disk.
    await removeStoredFile(storageKey).catch(console.error);
    throw error;
  }
}

export async function updateVisibility(publicationId, attachmentId, userId, visibility) {
  return prisma.$transaction(async tx => {
    // Share the publication lock with uploads and submission to protect the edit boundary.
    const [publication] = await tx.$queryRaw`
      SELECT status FROM Publication WHERE id = ${publicationId} AND ownerId = ${userId} FOR UPDATE
    `;
    if (!publication) fail('Publication not found', 404);
    if (!['DRAFT', 'CHANGES_REQUESTED'].includes(publication.status)) fail('Publication cannot be modified', 403);
    const file = await tx.attachment.findFirst({ where: { id: attachmentId, publicationId, isSuperseded: false } });
    if (!file) fail('Attachment not found', 404);
    if (!isSupportingAttachment(file)) fail('The main paper does not have a supporting-attachment visibility setting.');
    const updated = await tx.attachment.update({ where: { id: attachmentId }, data: { visibility }, select: attachmentSelect });
    await tx.auditEvent.create({ data: { userId, action: 'ATTACHMENT_VISIBILITY_UPDATED',
      details: { publicationId, attachmentId, previousVisibility: file.visibility, visibility } } });
    return updated;
  });
}

export async function addYouTubeLink(publicationId, userId, { url, title, visibility = 'ALL' }) {
  await requireEditablePublication(publicationId, userId);
  // Store only the video ID so the UI can build a link to YouTube.
  const youtubeVideoId = getYouTubeId(url);
  if (!youtubeVideoId) fail('Enter a valid HTTPS YouTube video link.');

  return saveAttachment(publicationId, userId, {
    fileName: title || 'YouTube video',
    mimeType: 'application/vnd.cdrd.youtube',
    size: 0,
    youtubeVideoId,
    visibility
  }, 'YOUTUBE_LINK_ADDED');
}

// Store links only; the server never fetches an author-supplied URL.
export async function addExternalLink(publicationId, userId, { kind, url, title, visibility = 'ALL' }) {
  await requireEditablePublication(publicationId, userId);
  const parsed = URL.parse(url);
  if (!parsed || parsed.protocol !== 'https:' || parsed.username || parsed.password ||
      /[\u0000-\u001f\u007f]/.test(url) || parsed.href.length > 2048) {
    fail('Enter a valid HTTPS link without a username or password.');
  }
  if (kind === 'GITHUB' && (parsed.hostname !== 'github.com' || parsed.port ||
      parsed.pathname.split('/').filter(Boolean).length < 2)) {
    fail('Enter a GitHub repository link, such as https://github.com/owner/project.');
  }
  if (kind === 'LINK' && !title) fail('Enter a title for the additional link.');

  return saveAttachment(publicationId, userId, {
    externalUrl: parsed.href,
    visibility,
    fileName: title || 'Source code (GitHub)',
    mimeType: kind === 'GITHUB' ? 'application/vnd.cdrd.github' : 'application/vnd.cdrd.link',
    size: 0
  }, 'EXTERNAL_LINK_ADDED');
}

// Store a location reference only. Never resolve, read or fetch the supplied path.
export async function addDatasetLocation(publicationId, userId, { path, title, visibility = 'ALL' }) {
  await requireEditablePublication(publicationId, userId);
  return saveAttachment(publicationId, userId, {
    datasetPath: path,
    visibility,
    fileName: title || 'Dataset location',
    mimeType: 'application/vnd.cdrd.dataset',
    size: 0
  }, 'DATASET_LOCATION_ADDED');
}

// Accept known YouTube URL formats and extract the video ID.
function getYouTubeId(value) {
  const url = URL.parse(value);
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port) return null;

  let id;
  if (url.hostname === 'youtu.be') {
    id = url.pathname.split('/')[1];
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) {
    const [, kind, video] = url.pathname.split('/');
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else if (['shorts', 'live', 'embed'].includes(kind)) id = video;
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id ?? '') ? id : null;
}

// Apply owner, reviewer, or library access rules before reading a stored file.
export async function getAttachment(id, user, { preview = false } = {}) {
  const file = await prisma.attachment.findUnique({
    where: { id },
    include: {
      publication: {
        include: { accessRule: true }
      }
    }
  });

  if (!file || file.isSuperseded || !file.storageKey) {
    fail('Document not found', 404);
  }

  const publication = file.publication;
  if (!canSeeAttachment(user, publication, file)) fail('Document not found', 404);
  const isOwner = publication.ownerId === user.id;
  const readContent = async () => {
    try {
      return await readStoredFile(file.storageKey);
    } catch (error) {
      if (error.code === 'ENOENT') fail('Document file not found', 404);
      throw error;
    }
  };
  const canReview = publication.status === 'PENDING_REVIEW' &&
    canAssessPublication(user, publication);

  // Preview returns rendered pages. The original file has a separate access check.
  if (preview) {
    if (file.mimeType !== 'application/pdf' ||
        !(canReadPublished(user, publication) || canReview)) {
      fail('Preview not found', 404);
    }
    return { file, readContent };
  } else if (!isOwner) {
    if (publication.status === 'PUBLISHED') {
      if (!canReadPublished(user, publication)) {
        fail('Document not found', 404);
      }

      if (!canDownloadPublished(user, publication)) {
        fail('Original file access is restricted. Use the publication preview.', 403);
      }
    } else {
      if (!canReview) {
        fail('Document not found', 404);
      }

      if (!user.permissions.includes('publication:download')) {
        fail('Original file access is restricted.', 403);
      }
    }
  }

  return {
    file,
    content: await readContent()
  };
}
export async function list(publicationId, userId) {
  const publication = await prisma.publication.findFirst({
    where: { id: publicationId, ownerId: userId }
  });

  if (!publication) fail('Publication not found', 404);

  return prisma.attachment.findMany({
    where: { publicationId, isSuperseded: false },
    select: attachmentSelect,
    orderBy: { uploadedAt: 'desc' }
  });
}
