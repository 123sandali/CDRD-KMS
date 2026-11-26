import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';

const database = new URL(process.env.MIGRATION_DATABASE_URL);
database.pathname = '/cdrd_kms_qa';
Object.assign(process.env, { DATABASE_URL: database.href, DB_NAME: 'cdrd_kms_qa',
  NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5174', UPLOAD_DIR: './uploads/qa' });
const { prisma } = await import('../src/config/database.js');
const { default: app } = await import('../src/app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}/api`;
const results = [];
let user;
async function check(name, run) {
  try { await run(); results.push({ check: name, status: 'Pass' }); }
  catch (error) { results.push({ check: name, status: 'Fail', details: error.message }); }
}
try {
  const designation = await prisma.designation.findUniqueOrThrow({ where: { name: 'Intern' } });
  const role = await prisma.role.findUniqueOrThrow({ where: { name: 'Intern' } });
  const password = randomBytes(24).toString('hex');
  user = await prisma.user.create({ data: { username: `qa_session_${randomBytes(6).toString('hex')}`,
    name: 'QA Session Check', designationId: designation.id,
    passwordHash: await bcrypt.hash(password, 12), mustChangePassword: false,
    roles: { create: { roleId: role.id } } } });
  const login = await fetch(base + '/auth/login', { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user.username, password }) });
  assert.equal(login.status, 200);
  const header = login.headers.get('set-cookie');
  const cookie = header.split(';')[0];
  await check('Session cookie is HttpOnly, Strict and API scoped', async () => {
    assert.match(header, /HttpOnly/i); assert.match(header, /SameSite=Strict/i); assert.match(header, /Path=\/api/);
  });
  await check('Authenticated profile works before logout', async () => {
    assert.equal((await fetch(base + '/auth/me', { headers: { Cookie: cookie } })).status, 200);
  });
  const logout = await fetch(base + '/auth/logout', { method: 'POST', headers: { Cookie: cookie } });
  await check('Logout expires the API cookie', async () => {
    assert.equal(logout.status, 200);
    assert.match(logout.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i);
    assert.match(logout.headers.get('set-cookie'), /Path=\/api/);
  });
  await check('Profile rejects requests without a cookie after logout', async () => {
    assert.equal((await fetch(base + '/auth/me')).status, 401);
  });
  await check('Copied session cookie cannot be replayed after logout', async () => {
    assert.equal((await fetch(base + '/auth/me', { headers: { Cookie: cookie } })).status, 401);
  });
  await check('A repeated old logout cannot revoke a fresh login', async () => {
    const fresh = await fetch(base + '/auth/login', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: user.username, password }) });
    assert.equal(fresh.status, 200);
    const freshCookie = fresh.headers.get('set-cookie').split(';')[0];
    assert.equal((await fetch(base + '/auth/logout', { method: 'POST', headers: { Cookie: cookie } })).status, 200);
    assert.equal((await fetch(base + '/auth/me', { headers: { Cookie: freshCookie } })).status, 200);
  });
  await check('Logout tolerates missing or malformed cookies', async () => {
    for (const headers of [{}, { Cookie: 'token=invalid' }]) {
      assert.equal((await fetch(base + '/auth/logout', { method: 'POST', headers })).status, 200);
    }
  });
  for (const origin of ['http://localhost:5174', 'https://untrusted.example']) {
    await check(`CORS preflight selects only the configured origin (${origin})`, async () => {
      const response = await fetch(base + '/auth/change-password', { method: 'OPTIONS', headers: {
        Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
      const allowed = response.headers.get('access-control-allow-origin');
      if (origin === 'http://localhost:5174') assert.equal(allowed, origin);
      else assert.notEqual(allowed, origin);
    });
  }
} finally {
  if (user) await prisma.user.update({ where: { id: user.id }, data: { isActive: false, sessionVersion: { increment: 1 } } });
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await prisma.$disconnect();
  await writeFile('../docs/testing/session-results.json', JSON.stringify({ date: new Date().toISOString(),
    scope: 'QA HTTP session and CORS checks. Does not simulate browser cookie enforcement.', results }, null, 2));
}
console.log(JSON.stringify(results, null, 2));
process.exitCode = results.some(result => result.status === 'Fail') ? 1 : 0;
