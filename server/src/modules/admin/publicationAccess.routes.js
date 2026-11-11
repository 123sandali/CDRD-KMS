import { Router } from 'express';
import { getPublications, saveAccessRule } from './publicationAccess.controller.js';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';

const router = Router();

router.use(
  requireAuth,
  requirePasswordChange,
  requirePermission('admin:access')
);

router.use((req, res, next) => {
  const isSuperAdmin = req.user.roles.some(
    ({ role }) => role.name === 'Super Admin'
  );

  if (!isSuperAdmin) {
    return res.status(403).json({ message: 'Super Admin access required' });
  }

  next();
});

router.get('/', getPublications);
router.put('/:id', saveAccessRule);

export default router;