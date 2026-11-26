import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { passwordVersion } from '../../middleware/auth.js';

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

export async function login(username, password) {
  const user = await prisma.user.findUnique({ where: { username } });

  if (!user?.isActive || !(await bcrypt.compare(password, user.passwordHash)))
    fail('Invalid credentials', 401);

  const token = jwt.sign(
    {
      id: user.id,
      passwordVersion: passwordVersion(user.passwordHash),
      sessionVersion: user.sessionVersion
    },
    env.JWT_SECRET,
    { expiresIn: '30m' }
  );

  return { token, mustChangePassword: user.mustChangePassword };
}

// Revoke existing account sessions; stale cookies cannot revoke a newer session.
export async function logout(token) {
  let session;
  try { session = jwt.verify(token, env.JWT_SECRET); }
  catch { return; }
  if (!Number.isInteger(session.id) || !Number.isInteger(session.sessionVersion)) return;
  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user || passwordVersion(user.passwordHash) !== session.passwordVersion) return;
  await prisma.user.updateMany({
    where: { id: user.id, passwordHash: user.passwordHash, sessionVersion: session.sessionVersion },
    data: { sessionVersion: { increment: 1 } }
  });
}

export async function changePassword(user, currentPassword, newPassword) {
  if (!(await bcrypt.compare(currentPassword, user.passwordHash)))
    fail('Current password is incorrect');

  if (await bcrypt.compare(newPassword, user.passwordHash))
    fail('Choose a different password');

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction(async tx => {
    // Reject the change if another request has already changed the account.
    const result = await tx.user.updateMany({
      where: {
        id: user.id,
        isActive: true,
        passwordHash: user.passwordHash,
        sessionVersion: user.sessionVersion
      },
      data: { passwordHash, mustChangePassword: false }
    });

    if (!result.count) fail('Your account changed. Sign in again.', 401);

    await tx.auditEvent.create({
      data: { userId: user.id, action: 'USER_PASSWORD_CHANGED' }
    });
  });
}
