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
    { id: user.id, passwordVersion: passwordVersion(user.passwordHash) },
    env.JWT_SECRET,
    { expiresIn: '30m' }
  );

  return { token, mustChangePassword: user.mustChangePassword };
}

export async function changePassword(user, currentPassword, newPassword) {
  if (!(await bcrypt.compare(currentPassword, user.passwordHash)))
    fail('Current password is incorrect');

  if (await bcrypt.compare(newPassword, user.passwordHash))
    fail('Choose a different password');

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(newPassword, 12),
      mustChangePassword: false
    }
  });
}