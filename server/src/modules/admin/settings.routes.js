import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';

const router = Router();
// The assessment service reads this key when deciding whether approval also publishes.
const releaseKey = 'requireReleaseAuthorization';

router.use(
  requireAuth,
  requirePasswordChange,
  requirePermission('admin:settings')
);

router.use((req, res, next) => {
  if (!req.user.roles.some(({ role }) => role.name === 'Super Admin')) {
    return res.status(403).json({ message: 'Super Admin access required' });
  }

  next();
});

router.get('/', async (req, res) => {
  const setting = await prisma.setting.findUnique({
    where: { key: releaseKey }
  });

  res.json({ requireReleaseAuthorization: setting?.value !== false });
});

router.put('/', async (req, res) => {
  const { requireReleaseAuthorization } = z.object({
    requireReleaseAuthorization: z.boolean()
  }).strict().parse(req.body);

  await prisma.$transaction(async tx => {
    await tx.setting.upsert({
      where: { key: releaseKey },
      create: { key: releaseKey, value: requireReleaseAuthorization },
      update: { value: requireReleaseAuthorization }
    });

    await tx.auditEvent.create({
      data: {
        userId: req.user.id,
        action: 'RELEASE_SETTING_UPDATED',
        details: { requireReleaseAuthorization }
      }
    });
  });

  res.json({ requireReleaseAuthorization });
});

export default router;