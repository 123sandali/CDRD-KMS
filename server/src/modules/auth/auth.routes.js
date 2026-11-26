import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from './auth.controller.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();

const wrap = fn => (req, res, next) =>
  Promise.resolve().then(() => fn(req, res, next)).catch(next);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: { message: 'Too many login attempts. Try again later.' }
});

router.post('/login', loginLimiter, wrap(auth.login));
router.post('/logout', wrap(auth.logout));
// Keep these routes open to signed-in users who still need to change a temporary password.
router.get('/me', requireAuth, auth.me);
router.post('/change-password', requireAuth, wrap(auth.changePassword));

export default router;
