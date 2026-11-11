import { z } from 'zod';
import * as service from './organization.service.js';

const kindSchema = z.enum(['wings', 'categories']);

const itemSchema = z.object({
  name: z.string().trim().min(2).max(100),
  isActive: z.boolean()
}).strict();

export async function getItems(req, res) {
  const kind = kindSchema.parse(req.params.kind);

  res.json(await service.getItems(kind));
}

export async function createItem(req, res) {
  const kind = kindSchema.parse(req.params.kind);
  const data = itemSchema.parse(req.body);

  const item = await service.saveItem(
    kind,
    null,
    data,
    req.user.id
  );

  res.status(201).json(item);
}

export async function updateItem(req, res) {
  const kind = kindSchema.parse(req.params.kind);

  const id = z.coerce.number()
    .int()
    .positive()
    .max(2147483647)
    .parse(req.params.id);

  const data = itemSchema.parse(req.body);

  res.json(await service.saveItem(
    kind,
    id,
    data,
    req.user.id
  ));
}