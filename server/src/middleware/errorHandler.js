import { ZodError } from 'zod';
import multer from 'multer';

export function errorHandler(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
        message: err.code === 'LIMIT_FILE_SIZE'
        ? 'File is too large'
        : 'Invalid file upload'
    });
    }
  const status = err instanceof ZodError ? 400 : err.status || 500;

  if (status === 500) console.error(err);

  res.status(status).json({
    message: status === 500 ? 'Internal Server Error' :
      err instanceof ZodError ? 'Invalid input' : err.message
  });
}