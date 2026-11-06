import { Router } from 'express';
import * as controller from './publication.controller.js';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';

const router = Router();

router.use(requireAuth, requirePasswordChange);

router.post('/', requirePermission('publication:create'), controller.create);
router.get(
  '/mine',
  requirePermission('publication:create'),
  controller.getMine
);
router.get('/counts', requirePermission('publication:create'), controller.getCounts);
router.get('/:id', controller.getById);
router.patch('/:id', requirePermission('publication:update'), controller.update);

export default router;