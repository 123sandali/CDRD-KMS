import { extname } from 'node:path';
import AdmZip from 'adm-zip';

const officeTypes = {
  '.docx': ['word/document.xml', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.xlsx': ['xl/workbook.xml', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  '.pptx': ['ppt/presentation.xml', 'application/vnd.openxmlformats-officedocument.presentationml.presentation']
};

// Inspect the contents; an extension or browser-supplied MIME type is not proof of format.
export function getFileType(file) {
  const ext = extname(file.originalname).toLowerCase();
  const b = file.buffer;
  if (!b.length) return null;

  if (ext === '.png' && b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      b.subarray(12, 16).toString() === 'IHDR') return 'image/png';
  if (['.jpg', '.jpeg'].includes(ext) && b.subarray(0, 3).toString('hex') === 'ffd8ff')
    return 'image/jpeg';
  if (ext === '.webp' && b.subarray(0, 4).toString() === 'RIFF' &&
      b.subarray(8, 12).toString() === 'WEBP' &&
      ['VP8 ', 'VP8L', 'VP8X'].includes(b.subarray(12, 16).toString())) return 'image/webp';
  if (ext === '.pdf' && b.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  if (ext === '.doc' && b.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1') {
    const hasMacros = ['VBA', 'Macros', '_VBA_PROJECT'].some(name => b.includes(Buffer.from(`${name}\0`, 'utf16le')));
    return hasMacros ? null : 'application/msword';
  }

  // Text attachments must be UTF-8 text, not a binary file renamed as TXT or CSV.
  if (['.txt', '.csv'].includes(ext)) {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(b);
      if (!text.trim() || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) return null;
      return ext === '.csv' ? 'text/csv' : 'text/plain';
    } catch { return null; }
  }

  if (!(officeTypes[ext] || ext === '.odt') || b.subarray(0, 4).toString('hex') !== '504b0304')
    return null;
  try {
    const zip = new AdmZip(b);
    const entries = zip.getEntries();
    // Bound package inspection and reject embedded macros, scripts and encrypted entries.
    if (entries.length > 2000 || entries.reduce((size, entry) => size + entry.header.size, 0) > 100 * 1024 * 1024 ||
        entries.some(entry => (entry.header.flags & 1) || /(^|\/)(vbaproject\.bin|basic|scripts)(\/|$)/i.test(entry.entryName)))
      return null;
    const readSmall = (name, limit) => {
      const entry = zip.getEntry(name);
      return entry && entry.header.size <= limit ? entry.getData().toString('utf8') : '';
    };
    if (ext === '.odt') {
      return readSmall('mimetype', 100) === 'application/vnd.oasis.opendocument.text' &&
        zip.getEntry('content.xml') && zip.getEntry('META-INF/manifest.xml')
        ? 'application/vnd.oasis.opendocument.text' : null;
    }
    const [mainPart, mimeType] = officeTypes[ext];
    const contentTypes = readSmall('[Content_Types].xml', 256 * 1024);
    if (zip.getEntry(mainPart) && contentTypes.includes(`${mimeType}.main+xml`) &&
        !/macroEnabled|vbaProject/i.test(contentTypes)) return mimeType;
  } catch { /* Malformed packages are rejected without unpacking them to disk. */ }
  return null;
}
