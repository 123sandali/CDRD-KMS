import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes.js';
import { requireAuth, requirePasswordChange } from '../middleware/auth.js';
import { requirePermission } from '../middleware/permission.js';
import organizationRoutes from '../modules/organization/organization.routes.js';
import publicationRoutes from '../modules/publications/publication.routes.js';
import attachmentRoutes from '../modules/attachments/attachment.routes.js';
import assessmentRoutes from '../modules/assessments/assessment.routes.js';
import userRoutes from '../modules/admin/user.routes.js';
import adminOrganizationRoutes from '../modules/admin/organization.routes.js';
import auditRoutes from '../modules/admin/audit.routes.js';
import publicationAccessRoutes from '../modules/admin/publicationAccess.routes.js';
import publicationDataRoutes from '../modules/admin/publicationData.routes.js';
import settingsRoutes from '../modules/admin/settings.routes.js';
import rolePermissionsRoutes from '../modules/admin/rolePermissions.routes.js';

const router = Router();

// Hosting checks can reach this endpoint without a session.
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
// List and upload under a publication. Open and preview by attachment ID.
router.use('/publications', attachmentRoutes);
router.use('/attachments', attachmentRoutes);
router.use('/assessments', assessmentRoutes);
router.use('/admin/users', userRoutes);
router.use('/admin/organization', adminOrganizationRoutes);
router.use('/admin/activity', auditRoutes);
router.use('/admin/publication-access', publicationAccessRoutes);
router.use('/admin/publication-data-visibility', publicationDataRoutes);
router.use('/admin/settings', settingsRoutes);
router.use('/admin/role-permissions', rolePermissionsRoutes);

export default router;
