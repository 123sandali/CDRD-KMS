import { Router } from 'express';
import * as controller from './organization.controller.js';
import {
  requireAuth,
  requirePasswordChange
} from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';

const router = Router();

router.use(
  requireAuth,
  requirePasswordChange,
  requirePermission('admin:organization')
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

router.get('/:kind', controller.getItems);
router.post('/:kind', controller.createItem);
router.put('/:kind/:id', controller.updateItem);

export default router;
