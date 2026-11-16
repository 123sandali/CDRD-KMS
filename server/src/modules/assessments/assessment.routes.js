import { Router } from 'express';
import * as controller from './assessment.controller.js';

import {
  requireAuth,
  requirePasswordChange
} from '../../middleware/auth.js';

import {
  requirePermission
} from '../../middleware/permission.js';

const router = Router();

router.use(
  requireAuth,
  requirePasswordChange,
  requirePermission('publication:assess')
);

router.get('/queue', controller.getQueue);

router.get('/:id', controller.getReviewDetails);

router.post(
  '/:id/claim',
  requirePermission('publication:claim'),
  controller.claim
);

router.post('/:id/decision', controller.recordDecision);

export default router;
