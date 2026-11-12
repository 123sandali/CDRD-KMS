import { ZodError } from 'zod';
import multer from 'multer';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'The file exceeds the upload size limit.' });
    }

    return res.status(400).json({
      message: 'Invalid file upload.'
    });
  }

  if (err instanceof ZodError) {
    const [issue] = err.issues;
    const field = issue?.path.join('.');
    const message = issue?.message || 'Check the submitted values.';
    return res.status(400).json({ message: field ? `${field}: ${message}` : message });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body contains invalid JSON.' });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'The request exceeds the size limit.' });
  }

  if (err.code === 'P2003') {
    return res.status(409).json({
      message: 'A referenced record is unavailable or still in use. Refresh and try again.'
    });
  }

  if (err.code === 'P2034') {
    return res.status(409).json({
      message: 'The record changed while you were saving. Refresh and try again.'
    });
  }

  if (Number.isInteger(err.status) && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ message: err.message });
  }

  if (err.status === 503) {
    return res.status(503).json({ message: err.message });
  }

  console.error('Request failed', { method: req.method, error: err.name, code: err.code });
  res.status(500).json({ message: 'The server could not complete the request. Please try again.' });
}
