import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env.js';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';
import * as controller from './attachment.controller.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_FILE_MB * 1024 * 1024, files: 1 }
});

router.post(
  '/:id/attachments',
  requireAuth,
  requirePasswordChange,
  requirePermission('publication:update'),
  upload.single('file'),
  controller.upload
);

router.get(
  '/:id/content',
  requireAuth,
  requirePasswordChange,
  controller.getContent
);
router.post(
  '/:id/attachments/youtube',
  requireAuth,
  requirePasswordChange,
  requirePermission('publication:update'),
  controller.addYouTubeLink
);
router.get(
  '/:id/preview',
  requireAuth,
  requirePasswordChange,
  controller.getPreview
);
router.get(
  '/:id/attachments',
  requireAuth,
  requirePasswordChange,
  controller.list
);

export default router;
