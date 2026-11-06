import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes.js';
import { requireAuth, requirePasswordChange } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permission.js';
import organizationRoutes from '../modules/organization/organization.routes.js';
import publicationRoutes from '../modules/publications/publication.routes.js';
import attachmentRoutes from '../modules/attachments/attachment.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ message: 'CDRD KMS API is running' });
});

router.use('/auth', authRoutes);
router.get('/assessments/test',
  requireAuth,
  requirePasswordChange,
  requirePermission('publication:assess'),
  (req, res) => res.json({ message: 'Assessment access granted' })
);

router.get('/admin/test',
  requireAuth,
  requirePasswordChange,
  requirePermission('admin:users'),
  (req, res) => res.json({ message: 'Admin access granted' })
);

router.use('/', organizationRoutes);
router.use('/publications', publicationRoutes);
router.use('/publications', attachmentRoutes);
router.use('/attachments', attachmentRoutes);

export default router;
