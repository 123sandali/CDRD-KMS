import { z } from 'zod';
import { getEvents } from './audit.service.js';

export async function getHistory(req, res) {
  const query = z.object({
    publicationTitle: z.string().trim().min(1).max(255).optional(),
    action: z.string().trim().min(1).max(100).optional(),

    user: z.string().trim().min(1).max(100).optional(),

    userId: z.coerce.number()
      .int()
      .positive()
      .max(2147483647)
      .optional(),

    page: z.coerce.number()
      .int()
      .min(1)
      .max(100000)
      .default(1),

    limit: z.coerce.number()
      .int()
      .min(1)
      .max(50)
      .default(20)
  }).strict().parse(req.query);

  res.json(await getEvents(query));
}
