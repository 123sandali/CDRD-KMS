import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';

export const passwordVersion = hash =>
  createHash('sha256').update(hash).digest('hex');

export async function requireAuth(req, res, next) {
  try {
    const { id, passwordVersion: version } =
      jwt.verify(req.cookies?.token, env.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id },
      include: {
        designation: true,
        wing: true,
        roles: { include: { role: true } }
      }
    });

    if (!user?.isActive || passwordVersion(user.passwordHash) !== version)
      return res.sendStatus(401);

    req.user = user;
    next();
  } catch {
    res.sendStatus(401);
  }
}