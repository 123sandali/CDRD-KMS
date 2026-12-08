import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env.js';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';
import * as controller from './attachment.controller.js';

const router = Router();

// Hold one size-limited upload in memory for validation before writing to disk.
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

// Authors can adjust supporting-file audiences while a draft or revision is editable.
router.patch(
  '/:publicationId/attachments/:attachmentId/visibility',
  requireAuth,
  requirePasswordChange,
  requirePermission('publication:update'),
  controller.updateVisibility
);

router.get(
  // Here :id is an attachment ID. The service checks access to the original file.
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
  // Preview returns one rendered PDF page for the scrollable reader.
  '/:id/preview',
  requireAuth,
  requirePasswordChange,
  controller.getPreview
);
// Optional external resources follow the same author and draft restrictions as uploads.
router.post(
  '/:id/attachments/links',
  requireAuth,
  requirePasswordChange,
  requirePermission('publication:update'),
  controller.addExternalLink
);
// Dataset locations are references, with the same author and draft checks as other attachments.
router.post(
  '/:id/attachments/datasets',
  requireAuth,
  requirePasswordChange,
  requirePermission('publication:update'),
  controller.addDatasetLocation
);
router.get(
  '/:id/attachments',
  requireAuth,
  requirePasswordChange,
  controller.list
);

export default router;
