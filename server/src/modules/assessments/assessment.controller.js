import { z } from 'zod';
import * as service from './assessment.service.js';

export async function getQueue(req, res) {
  const query = z.object({
    wingId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
  }).parse(req.query);

  res.json(await service.getQueue(req.user, query));
}
export async function getReviewDetails(req, res) {
  const { id } = z.object({
    id: z.string()
      .regex(/^[1-9]\d*$/, 'Invalid publication ID')
      .transform(Number)
      .refine(
        value => Number.isSafeInteger(value) &&
          value <= 2147483647,
        'Invalid publication ID'
      )
  }).parse(req.params);

  const publication = await service.getReviewDetails(
    id,
    req.user
  );

  res.json(publication);
}

export async function claim(req, res) {
  const { id } = z.object({
    id: z.string()
      .regex(/^[1-9]\d*$/, 'Invalid publication ID')
      .transform(Number)
      .refine(
        value => Number.isSafeInteger(value) &&
          value <= 2147483647,
        'Invalid publication ID'
      )
  }).parse(req.params);

  res.json(await service.claim(id, req.user));
}
export async function recordDecision(req, res) {
  const id = z.coerce.number()
    .int()
    .positive()
    .max(2147483647)
    .parse(req.params.id);

  const data = z.object({
    decision: z.enum([
      'APPROVE',
      'REQUEST_CHANGES',
      'REJECT'
    ]),
    comment: z.string().trim().max(5000).default('')
  }).refine(
    data => data.decision === 'APPROVE' || data.comment.length > 0,
    {
      message: 'Please provide a comment when requesting changes or rejecting.',
      path: ['comment']
    }
  ).parse(req.body);

  res.json(await service.recordDecision(id, req.user, data));
}