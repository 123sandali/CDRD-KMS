import { Router } from 'express';
import { getHistory } from './audit.controller.js';
import {
  requireAuth,
  requirePasswordChange
} from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';

const router = Router();

router.use(
  requireAuth,
  requirePasswordChange,
  requirePermission('audit:view')
);

router.use((req, res, next) => {
  const isSuperAdmin = req.user.roles.some(
    ({ role }) => role.name === 'Super Admin'
  );

  if (!isSuperAdmin) {
    return res.status(403).json({
      message: 'Super Admin access required'
    });
  }

  next();
});

// This is the admin activity log. Authors see publication status history separately.
router.get('/', getHistory);

export default router;