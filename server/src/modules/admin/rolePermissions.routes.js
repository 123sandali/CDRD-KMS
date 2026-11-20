import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { requireAuth, requirePasswordChange } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/permission.js';

const router = Router();

// Keep administrative and release permissions outside this editor.
const editablePermissions = [
  'publication:read',
  'publication:download',
  'publication:create',
  'publication:update',
  'publication:submit',
  'publication:assess',
  'publication:claim'
];

router.use(
  requireAuth,
  requirePasswordChange,
  requirePermission('admin:roles')
);

router.use((req, res, next) => {
  if (!req.user.roles.some(({ role }) => role.name === 'Super Admin')) {
    return res.status(403).json({ message: 'Super Admin access required' });
  }

  next();
});

router.get('/', async (req, res) => {
  const roles = await prisma.role.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      permissions: {
        select: { permission: { select: { key: true } } }
      }
    }
  });

  res.json({
    editablePermissions,
    roles: roles.map(role => ({
      id: role.id,
      name: role.name,
      locked: role.name === 'Super Admin',
      permissions: role.permissions.map(({ permission }) => permission.key)
    }))
  });
});

router.put('/:id', async (req, res) => {
  const roleId = z.coerce.number().int().positive().max(2147483647).parse(req.params.id);
  const { permissions } = z.object({
    permissions: z.array(z.enum(editablePermissions)).max(editablePermissions.length)
  }).strict().parse(req.body);

  const keys = [...new Set(permissions)];

  const result = await prisma.$transaction(async tx => {
    const role = await tx.role.findUnique({
      where: { id: roleId },
      select: { id: true, name: true }
    });

    if (!role) {
      throw Object.assign(new Error('Role not found.'), { status: 404 });
    }

    if (role.name === 'Super Admin') {
      throw Object.assign(new Error('Super Admin permissions are locked.'), { status: 403 });
    }

    const selected = await tx.permission.findMany({
      where: { key: { in: keys } },
      select: { id: true }
    });

    if (selected.length !== keys.length) {
      throw Object.assign(new Error('A selected permission is missing from the database.'), {
        status: 409
      });
    }

    // Replace only the permissions managed by this screen.
    await tx.rolePermission.deleteMany({
      where: {
        roleId,
        permission: { key: { in: editablePermissions } }
      }
    });

    if (selected.length) {
      await tx.rolePermission.createMany({
        data: selected.map(({ id }) => ({ roleId, permissionId: id }))
      });
    }

    await tx.auditEvent.create({
      data: {
        userId: req.user.id,
        action: 'ROLE_PERMISSIONS_UPDATED',
        details: { roleId, roleName: role.name, permissions: keys }
      }
    });

    return { roleId, permissions: keys };
  });

  res.json(result);
});

export default router;