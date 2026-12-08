import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';
import { attachmentVisibilities } from '../attachments/attachment.types.js';
import { sendAttachment } from '../attachments/attachment.response.js';
import * as service from './publicationData.service.js';

const router = Router();
const positiveId = z.coerce.number().int().positive().max(2147483647);
router.use(requireAuth, requirePasswordChange, requirePermission('admin:access'));
// Match Publication Settings: these controls belong to Super Admins.
router.use((req, res, next) => {
  if (!req.user.roles.some(({ role }) => role.name === 'Super Admin'))
    return res.status(403).json({ message: 'Super Admin access required' });
  next();
});

router.get('/suggestions', async (req, res) => {
  const { search } = z.object({ search: z.string().trim().max(200).default('') }).strict().parse(req.query);
  res.json(await service.suggest(search));
});
router.get('/:id', async (req, res) => {
  res.json(await service.getPublication(positiveId.parse(req.params.id)));
});
router.put('/:id', async (req, res) => {
  const publicationId = positiveId.parse(req.params.id);
  const { items } = z.object({ items: z.array(z.object({
    id: z.number().int().positive().max(2147483647),
    visibility: z.enum(attachmentVisibilities), expectedVisibility: z.enum(attachmentVisibilities)
  }).strict()).min(1).max(200).refine(items => new Set(items.map(item => item.id)).size === items.length, 'Duplicate attachments are not allowed.') }).strict().parse(req.body);
  res.json(await service.saveVisibility(publicationId, items, req.user.id));
});
router.get('/:id/attachments/:attachmentId/content', requirePermission('publication:download'), async (req, res) => {
  const { file, content } = await service.getContent(positiveId.parse(req.params.id), positiveId.parse(req.params.attachmentId));
  sendAttachment(res, file, content, req.query.download === 'true');
});
export default router;
