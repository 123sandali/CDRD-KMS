import { imageTypes } from './attachment.types.js';

// Reuse the same safe download headers for reader and administration routes.
export function sendAttachment(res, file, content, download) {
  const safeName = file.fileName.replace(/[\r\n"\\]/g, '_');
  const inline = !download && (file.mimeType === 'application/pdf' || imageTypes.includes(file.mimeType));
  res.attachment(safeName);
  if (inline) res.set('Content-Disposition', res.get('Content-Disposition').replace(/^attachment/, 'inline'));
  res.set({ 'Content-Type': file.mimeType, 'Content-Length': content.length,
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.send(content);
}
