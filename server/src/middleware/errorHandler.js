import { ZodError } from 'zod';

export function errorHandler(err, req, res, next) {
  const status = err instanceof ZodError ? 400 : err.status || 500;

  if (status === 500) console.error(err);

  res.status(status).json({
    message: status === 500 ? 'Internal Server Error' :
      err instanceof ZodError ? 'Invalid input' : err.message
  });
}