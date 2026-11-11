import { Router } from 'express';
import {
  requireAuth,
  requirePasswordChange
} from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';
import {
  getUsers,
  createUser,
  getUserOptions,
  getUser,
  updateUser,
  setUserActive,
  resetPassword
} from './user.controller.js';

const router = Router();

router.use(
  requireAuth,
  requirePasswordChange,
  requirePermission('admin:users')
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

router.get('/', getUsers);
router.post('/', createUser);

router.get('/options', getUserOptions);
router.get('/:id', getUser);
router.put('/:id', updateUser);
router.patch('/:id/status', setUserActive);
router.post('/:id/reset-password', resetPassword);

export default router;
