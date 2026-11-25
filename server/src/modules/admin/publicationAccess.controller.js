import { z } from 'zod';
import * as service from './publicationAccess.service.js';

export async function getPublications(req, res) {
  const query = z.object({
    search: z.string().trim().min(1).max(200).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  }).strict().parse(req.query);

  res.json(await service.getPublications(query));
}

export async function saveAccessRule(req, res) {
  const publicationId = z.coerce.number()
    .int()
    .positive()
    .max(2147483647)
    .parse(req.params.id);

  const data = z.object({
    visibility: z.enum(['ALL_STAFF', 'WING_ONLY']),
    allowDownload: z.boolean(),
    isShown: z.boolean().default(true)
  }).strict().parse(req.body);

  res.json(await service.saveAccessRule(publicationId, data, req.user.id));
}