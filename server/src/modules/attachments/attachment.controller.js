import * as service from './attachment.service.js';

export async function upload(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0)
    return res.status(400).json({ message: 'Invalid publication ID' });

  const attachment = await service.upload(id, req.user.id, req.file);

  res.status(201).json(attachment);
}
export async function getContent(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0)
    return res.status(400).json({ message: 'Invalid attachment ID' });

  const download = req.query.download === 'true';
  const { file, content } = await service.getAttachment(id, req.user, download);

  const safeName = file.fileName.replace(/[\r\n"\\]/g, '_');

  res.set({
    'Content-Type': file.mimeType,
    'Content-Disposition': `${download || file.mimeType !== 'application/pdf' ? 'attachment' : 'inline'}; filename="${safeName}"`,
    'Content-Length': content.length,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff'
  });

  res.send(content);
}
export async function list(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0)
    return res.status(400).json({ message: 'Invalid publication ID' });

  res.json(await service.list(id, req.user.id));
}