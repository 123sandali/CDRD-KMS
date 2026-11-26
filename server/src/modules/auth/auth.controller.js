import { z } from 'zod';
import * as auth from './auth.service.js';
import { env } from '../../config/env.js';

// Only API requests need the session cookie. Use the same scope when clearing it.
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/api'
};

export async function login(req, res) {
  const { username, password } = z.object({
    username: z.string().min(1),
    password: z.string().min(1)
  }).parse(req.body);

  const result = await auth.login(username, password);

  res.cookie('token', result.token, {
    ...cookieOptions,
    maxAge: 30 * 60 * 1000
  });

  res.json({
    message: 'Login successful',
    mustChangePassword: result.mustChangePassword
  });
}

export async function logout(req, res) {
  await auth.logout(req.cookies?.token);
  res.clearCookie('token', cookieOptions);
  res.json({ message: 'Logged out' });
}

// Restore the client session with the current profile and permissions.
export function me(req, res) {
  const {
    id, name, username, designation,
    wing, roles, permissions, mustChangePassword
  } = req.user;

  res.json({
    id, name, username, designation, wing,
    roles: roles.map(({ role }) => role.name),
    permissions,
    mustChangePassword
  });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = z.object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(12).refine(
      password => Buffer.byteLength(password, 'utf8') <= 72,
      'Password must not exceed 72 bytes.'
    )
  }).parse(req.body);

  await auth.changePassword(req.user, currentPassword, newPassword);

  res.clearCookie('token', cookieOptions);
  res.json({ message: 'Password changed. Please log in again.' });
}
