import { Router } from 'express';
import * as controller from './organization.controller.js';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';

const router = Router();

router.use(requireAuth, requirePasswordChange);

router.get('/wings', controller.getWings);
router.get('/categories', controller.getCategories);
router.get('/publication-types', controller.getTypes);

export default router;