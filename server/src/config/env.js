import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test'])
    .default('development'),

  PORT: z.coerce.number().int().min(1).max(65535).default(5000),

  CLIENT_URL: z.string().url(),

  DATABASE_URL: z.string().startsWith('mysql://'),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),

  JWT_SECRET: z.string().min(32),

  UPLOAD_DIR: z.string().default('./uploads'),
  PDF_PREVIEW_BIN: z.string().min(1).default('pdftoppm'),

  MAX_FILE_MB: z.coerce.number().positive().default(25),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error('Invalid environment configuration:');
  console.error(z.flattenError(result.error));
  process.exit(1);
}

export const env = result.data;
