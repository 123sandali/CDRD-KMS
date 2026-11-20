import { execFile } from 'node:child_process';
import { env } from '../../config/env.js';

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const pageCache = new Map();
const pendingPages = new Map();
const maxCacheBytes = 16 * 1024 * 1024;
let cacheBytes = 0;
let activePreviews = 0;

// Evict the least recently used pages to keep the cache within its limits.
function cachePage(key, image) {
  if (pageCache.has(key)) return;

  while (pageCache.size >= 48 || cacheBytes + image.length > maxCacheBytes) {
    const oldest = pageCache.keys().next().value;
    cacheBytes -= pageCache.get(oldest).length;
    pageCache.delete(oldest);
  }

  pageCache.set(key, image);
  cacheBytes += image.length;
}

export async function renderPdfPage(readPdf, page, storageKey) {
  const key = storageKey && `${storageKey}:${page}`;
  if (key && pageCache.has(key)) {
    const image = pageCache.get(key);
    pageCache.delete(key);
    pageCache.set(key, image);
    return image;
  }

  // Requests for the same page share a render already in progress.
  if (key && pendingPages.has(key)) return pendingPages.get(key);

  const pending = renderPage(readPdf, page);
  if (key) pendingPages.set(key, pending);
  try {
    const image = await pending;
    if (key) cachePage(key, image);
    return image;
  } finally {
    if (key) pendingPages.delete(key);
  }
}

// Use Poppler to turn a single PDF page into a PNG.
async function renderPage(readPdf, page) {
  // Cap concurrent renders because each one starts a separate process.
  if (activePreviews >= 2) {
    throw Object.assign(new Error('The preview service is busy. Try again shortly.'), { status: 503 });
  }

  activePreviews++;
  try {
    const pdf = await readPdf();
    return await new Promise((resolve, reject) => {
      const child = execFile(
        env.PDF_PREVIEW_BIN,
        ['-f', String(page), '-l', String(page), '-singlefile', '-scale-to', '1600', '-png', '-'],
        { encoding: 'buffer', timeout: 10000, maxBuffer: 8 * 1024 * 1024, windowsHide: true },
        (error, output, stderr) => {
          if (error?.code === 'ENOENT') {
            return reject(Object.assign(new Error('PDF preview is unavailable on this server.'), { status: 503 }));
          }

          if (error?.killed) {
            return reject(Object.assign(new Error('PDF preview timed out. Try again.'), { status: 503 }));
          }

          if (String(stderr).includes('Wrong page range')) {
            return reject(Object.assign(new Error('This PDF has no such page.'), { status: 404 }));
          }

          if (error || !output.subarray(0, pngSignature.length).equals(pngSignature)) {
            return reject(Object.assign(new Error('Unable to render this PDF page.'), { status: 422 }));
          }

          resolve(output);
        }
      );

      child.stdin.on('error', () => {
        // The renderer can close its input early when it rejects a document.
      });
      child.stdin.end(pdf);
    });
  } finally {
    activePreviews--;
  }
}
