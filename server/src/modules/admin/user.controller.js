import { z } from 'zod';
import * as service from './user.service.js';

export async function getUsers(req, res) {
  const query = z.object({
    search: z.string().trim().min(1).max(100).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  }).strict().parse(req.query);

  res.json(await service.getUsers(query));
}

export async function createUser(req, res) {
  const id = z.number().int().positive().max(2147483647);

  const data = z.object({
    name: z.string().trim().min(2).max(100),

    username: z.string()
      .trim()
      .toLowerCase()
      .min(3)
      .max(50)
      .regex(
        /^[a-z0-9._-]+$/,
        'Use letters, numbers, dots, underscores, or hyphens.'
      ),

    password: z.string()
      .min(12)
      .refine(
        value => Buffer.byteLength(value, 'utf8') <= 72,
        'Password must not exceed 72 bytes.'
      ),

    designationId: id,
    wingId: id.nullable(),

    roleIds: z.array(id)
      .min(1)
      .max(20)
      .refine(
        values => new Set(values).size === values.length,
        'Do not select the same role twice.'
      )
  }).strict().parse(req.body);

  const user = await service.createUser(data, req.user.id);

  res.status(201).json(user);
}
export async function getUserOptions(req, res) {
  res.json(await service.getUserOptions());
}
const userIdSchema = z.coerce.number()
  .int()
  .positive()
  .max(2147483647);

export async function getUser(req, res) {
  const id = userIdSchema.parse(req.params.id);

  res.json(await service.getUser(id));
}

export async function updateUser(req, res) {
  const id = userIdSchema.parse(req.params.id);
  const referenceId = z.number().int().positive().max(2147483647);

  const data = z.object({
    name: z.string().trim().min(2).max(100),
    designationId: referenceId,
    wingId: referenceId.nullable(),
    roleIds: z.array(referenceId)
      .min(1)
      .max(20)
      .refine(
        values => new Set(values).size === values.length,
        'Do not select the same role twice.'
      )
  }).strict().parse(req.body);

  res.json(await service.updateUser(id, data, req.user.id));
}
export async function setUserActive(req, res) {
  const id = userIdSchema.parse(req.params.id);

  const { isActive } = z.object({
    isActive: z.boolean()
  }).strict().parse(req.body);

  res.json(await service.setUserActive(id, isActive, req.user.id));
}

export async function resetPassword(req, res) {
  const id = userIdSchema.parse(req.params.id);

  const { password } = z.object({
    password: z.string()
      .min(12)
      .refine(
        value => Buffer.byteLength(value, 'utf8') <= 72,
        'Password must not exceed 72 bytes.'
      )
  }).strict().parse(req.body);

  res.json(await service.resetPassword(id, password, req.user.id));
}