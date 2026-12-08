import * as service from './attachment.service.js';
import { renderPdfPage } from './pdfPreview.js';
import { z } from 'zod';
import { imageTypes, attachmentVisibilities } from './attachment.types.js';

export async function upload(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0)
    return res.status(400).json({ message: 'Invalid publication ID' });

  const input = z.object({
    kind: z.enum(['MAIN', 'SUPPORTING', 'IMAGE']).optional(),
    title: z.string().trim().min(1).max(191).optional(),
    visibility: z.enum(attachmentVisibilities).default('ALL')
  }).strict().parse(req.body);
  const attachment = await service.upload(id, req.user.id, req.file, input);

  res.status(201).json(attachment);
}

export async function updateVisibility(req, res) {
  const positiveId = z.coerce.number().int().positive().max(2147483647);
  const { publicationId, attachmentId } = z.object({ publicationId: positiveId, attachmentId: positiveId }).parse(req.params);
  const { visibility } = z.object({ visibility: z.enum(attachmentVisibilities) }).strict().parse(req.body);
  res.json(await service.updateVisibility(publicationId, attachmentId, req.user.id, visibility));
}
export async function getContent(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0)
    return res.status(400).json({ message: 'Invalid attachment ID' });

  const download = req.query.download === 'true';
  const { file, content } = await service.getAttachment(id, req.user);

  const safeName = file.fileName.replace(/[\r\n"\\]/g, '_');
  const inline = !download && (file.mimeType === 'application/pdf' || imageTypes.includes(file.mimeType));
  res.attachment(safeName);
  if (inline) res.set('Content-Disposition', res.get('Content-Disposition').replace(/^attachment/, 'inline'));

  res.set({
    'Content-Type': file.mimeType,
    'Content-Length': content.length,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  });

  res.send(content);
}

export async function addYouTubeLink(req, res) {
  const id = z.coerce.number().int().positive().max(2147483647).parse(req.params.id);
  const input = z.object({
    url: z.string().trim().min(1).max(2048),
    title: z.string().trim().max(191).optional(),
    visibility: z.enum(attachmentVisibilities).default('ALL')
  }).strict().parse(req.body);
  res.status(201).json(await service.addYouTubeLink(id, req.user.id, input));
}

export async function addExternalLink(req, res) {
  const id = z.coerce.number().int().positive().max(2147483647).parse(req.params.id);
  const input = z.object({
    kind: z.enum(['GITHUB', 'LINK']),
    url: z.string().trim().min(1).max(2048),
    title: z.string().trim().max(191).optional(),
    visibility: z.enum(attachmentVisibilities).default('ALL')
  }).strict().parse(req.body);
  res.status(201).json(await service.addExternalLink(id, req.user.id, input));
}

export async function addDatasetLocation(req, res) {
  const id = z.coerce.number().int().positive().max(2147483647).parse(req.params.id);
  const input = z.object({
    path: z.string().trim().min(1).max(2048).regex(/^[^\u0000-\u001f\u007f]+$/, 'Enter a path on one line without control characters.'),
    title: z.string().trim().max(191).optional(),
    visibility: z.enum(attachmentVisibilities).default('ALL')
  }).strict().parse(req.body);
  res.status(201).json(await service.addDatasetLocation(id, req.user.id, input));
}

export async function getPreview(req, res) {
  const id = Number(req.params.id);
  const page = Number(req.query.page ?? 1);

  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647 ||
      !Number.isSafeInteger(page) || page <= 0 || page > 2147483647) {
    return res.status(400).json({ message: 'Invalid attachment or page number' });
  }

  const { file, readContent } = await service.getAttachment(id, req.user, { preview: true });
  // Check access before using the shared page cache.
  const image = await renderPdfPage(readContent, page, file.storageKey);

  res.set({
    'Content-Type': 'image/png',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  }).send(image);
}
export async function list(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0)
    return res.status(400).json({ message: 'Invalid publication ID' });

  res.json(await service.list(id, req.user.id));
}
