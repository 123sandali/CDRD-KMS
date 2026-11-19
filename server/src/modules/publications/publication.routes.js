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
router.post(
  '/:id/submit',
  requirePermission('publication:submit'),
  controller.submit
);
router.get(
  '/:id/history',
  requirePermission('publication:create'),
  controller.getHistory
);
router.get(
  '/:id/feedback',
  requirePermission('publication:create'),
  controller.getFeedback
);
router.get(
  '/approved',
  requirePermission('publication:publish'),
  controller.getApproved
);

router.post(
  '/:id/publish',
  requirePermission('publication:publish'),
  controller.publish
);
router.get(
  '/',
  requirePermission('publication:read'),
  controller.getLibrary
);
router.get(
  '/library/:id',
  requirePermission('publication:read'),
  controller.getLibraryDetails
);
router.get('/:id', controller.getById);
router.patch('/:id', requirePermission('publication:update'), controller.update);
router.delete('/:id', requirePermission('publication:update'), controller.remove);

export default router;