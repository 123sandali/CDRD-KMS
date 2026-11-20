import { z } from 'zod';
import * as service from './publication.service.js';

const getId = req => z.coerce.number().int().positive().parse(req.params.id);

const schema = z.object({
  title: z.string().trim().min(3).max(255),
  abstract: z.string().trim().min(10),
  year: z.number().int().min(1900).max(2100),
  wingId: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  typeId: z.number().int().positive(),
  authors: z.array(z.string().trim().min(1)).min(1)
}).strict();

export async function create(req, res) {
  const data = schema.parse(req.body);
  const publication = await service.create(data, req.user.id);
  res.status(201).json(publication);
}

export async function getById(req, res) {
  res.json(await service.getById(getId(req), req.user));
}

export async function update(req, res) {
  const data = schema.partial().parse(req.body);
  res.json(await service.update(getId(req), data, req.user.id));
}

export async function remove(req, res) {
  await service.remove(getId(req), req.user.id);
  res.json({ message: 'Draft deleted' });
}

export async function getMine(req, res) {
  const query = z.object({
    status: z.enum([
      'DRAFT',
      'PENDING_REVIEW',
      'CHANGES_REQUESTED',
      'APPROVED',
      'REJECTED',
      'PUBLISHED'
    ]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10)
  }).parse(req.query);

  res.json(await service.getMyPublications(req.user.id, query));
}
export async function getCounts(req, res) {
  res.json(await service.getStatusCounts(req.user.id));
}
export async function submit(req, res) {
  const publication = await service.submit(getId(req), req.user.id);
  res.json({
    message: 'Publication submitted for review',
    publication
  });
}
export async function getHistory(req, res) {
  res.json(await service.getHistory(getId(req), req.user.id));
}
export async function getFeedback(req, res) {
  const id = z.coerce.number()
    .int()
    .positive()
    .max(2147483647)
    .parse(req.params.id);

  res.json(await service.getFeedback(id, req.user.id));
}

export async function getApproved(req, res) {
  res.json(await service.getApproved());
}

export async function publish(req, res) {
  const id = z.coerce.number()
    .int()
    .positive()
    .max(2147483647)
    .parse(req.params.id);

  res.json(await service.publish(id, req.user.id));
}

export async function getLibrary(req, res) {
  const positiveId = z.coerce.number()
    .int()
    .positive()
    .max(2147483647);

  const query = z.object({
    search: z.string().trim().min(1).max(200).optional(),
    author: z.string().trim().min(1).max(200).optional(),
    wingId: positiveId.optional(),
    categoryId: positiveId.optional(),
    typeId: positiveId.optional(),
    year: z.coerce.number().int().min(1900).max(2100).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  }).strict().parse(req.query);

  res.json(await service.getLibrary(query, req.user));
}

export async function getLibraryDetails(req, res) {
  const id = z.coerce.number()
    .int()
    .positive()
    .max(2147483647)
    .parse(req.params.id);

  res.json(await service.getLibraryDetails(id, req.user));
}