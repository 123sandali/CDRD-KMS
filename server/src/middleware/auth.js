import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';

// A password change or reset makes tokens issued for the old hash invalid.
export const passwordVersion = hash =>
  createHash('sha256').update(hash).digest('hex');

export async function requireAuth(req, res, next) {
  try {
    const { id, passwordVersion: version, sessionVersion } =
      jwt.verify(req.cookies?.token, env.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        designation: true,
        wing: true,
        roles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } }
              }
            }
          }
        }
      }
    });

    if (!user?.isActive || sessionVersion !== user.sessionVersion ||
        passwordVersion(user.passwordHash) !== version)
      return res.sendStatus(401);

    // Read permissions from the database so role edits apply on the next request.
    user.permissions = [
      ...new Set(user.roles.flatMap(({ role }) =>
        role.permissions.map(({ permission }) => permission.key)
      ))
    ];

    req.user = user;
    next();
  } catch {
    res.sendStatus(401);
  }
}

export function requirePasswordChange(req, res, next) {
  if (req.user.mustChangePassword)
    return res.status(403).json({ message: 'Change your password first' });

  next();
}
