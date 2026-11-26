import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

// A fresh schema lets us test the last-admin rule without disabling existing accounts.
const schema = `cdrd_kms_qa_guard_${randomBytes(6).toString('hex')}`;
const source = new URL(process.env.MIGRATION_DATABASE_URL);
const setup = new PrismaClient({ datasources: { db: { url: source.href } } });
const target = new URL(source); target.pathname = '/' + schema;
const password = randomBytes(24).toString('hex');
const results = [];
let created = false, isolated = true, prisma, server, originalSetting;
const fixtureIds = [];
async function check(name, run) {
  try { await run(); results.push({ check: name, status: 'Pass' }); }
  catch (error) { results.push({ check: name, status: 'Fail', details: error.message }); }
}
try {
  assert(/^cdrd_kms_qa_guard_[a-f0-9]{12}$/.test(schema));
  await setup.$executeRawUnsafe(`CREATE DATABASE \`${schema}\` CHARACTER SET utf8mb4`); created = true;
  Object.assign(process.env, { DATABASE_URL: target.href, MIGRATION_DATABASE_URL: target.href,
    DB_NAME: schema, NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5174', UPLOAD_DIR: './uploads/qa',
    SEED_ADMIN_USERNAME: 'qa_guard_admin', SEED_ADMIN_PASSWORD: password });
  for (const args of [['node_modules/prisma/build/index.js', 'migrate', 'deploy'], ['prisma/seed.js']]) {
    const child = spawnSync(process.execPath, args, { env: process.env, encoding: 'utf8' });
    if (child.status !== 0) {
      results.push({ check: 'Disposable last-admin environment', status: 'Blocked',
        details: 'The migration account needs full privileges on the disposable schema. Last-admin checks were not run.' });
      isolated = false;
      target.pathname = '/cdrd_kms_qa';
      Object.assign(process.env, { DATABASE_URL: target.href, MIGRATION_DATABASE_URL: target.href, DB_NAME: 'cdrd_kms_qa' });
      break;
    }
  }
  ({ prisma } = await import('../src/config/database.js'));
  const { login } = await import('../src/modules/auth/auth.service.js');
  const { setUserActive } = await import('../src/modules/admin/user.service.js');
  const { default: app } = await import('../src/app.js');
  server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  function request(path, user, body, method = body ? 'PUT' : 'GET') {
    return fetch(base + path, { method, headers: { ...(user && { Cookie: user.cookie }),
      ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
  }
  const roles = await prisma.role.findMany(), designations = await prisma.designation.findMany();
  const passwordHash = await bcrypt.hash(password, 12);
  originalSetting = await prisma.setting.findUnique({ where: { key: 'requireReleaseAuthorization' } });
  async function account(role, index) {
    const designation = role.name === 'Super Admin' ? 'Staff Officer I (SO I)' : role.name;
    const user = await prisma.user.create({ data: { name: 'QA Guard ' + role.name, username: `${schema}_${index}`,
      passwordHash, designationId: designations.find(d => d.name === designation).id, mustChangePassword: false,
      roles: { create: { roleId: role.id } } } });
    fixtureIds.push(user.id);
    return { ...user, cookie: 'token=' + (await login(user.username, password)).token };
  }
  const first = isolated
    ? await prisma.user.update({ where: { username: 'qa_guard_admin' }, data: { mustChangePassword: false } })
    : await account(roles.find(r => r.name === 'Super Admin'), 'first');
  first.cookie = 'token=' + (await login(first.username, password)).token;
  const second = await account(roles.find(r => r.name === 'Super Admin'), 'second');
  for (const role of roles.filter(r => r.name !== 'Super Admin')) {
    const staff = await account(role, role.id);
    await check(`${role.name} cannot change portal settings`, async () => {
      const before = await prisma.setting.findUnique({ where: { key: 'requireReleaseAuthorization' } });
      assert.equal((await request('/admin/settings', staff, { requireReleaseAuthorization: false })).status, 403);
      assert.deepEqual(await prisma.setting.findUnique({ where: { key: 'requireReleaseAuthorization' } }), before);
    });
  }
  await check('Anonymous settings write is denied', async () => {
    assert.equal((await request('/admin/settings', null, { requireReleaseAuthorization: false })).status, 401);
  });
  for (const body of [{}, { requireReleaseAuthorization: 'false' }, { requireReleaseAuthorization: 0 },
    { requireReleaseAuthorization: null }, { requireReleaseAuthorization: [] },
    { requireReleaseAuthorization: true, unexpected: true }]) {
    await check('Invalid setting payload rejected: ' + JSON.stringify(body), async () => {
      const before = await prisma.setting.findUnique({ where: { key: 'requireReleaseAuthorization' } });
      const audits = await prisma.auditEvent.count({ where: { action: 'RELEASE_SETTING_UPDATED' } });
      assert.equal((await request('/admin/settings', first, body)).status, 400);
      assert.deepEqual(await prisma.setting.findUnique({ where: { key: 'requireReleaseAuthorization' } }), before);
      assert.equal(await prisma.auditEvent.count({ where: { action: 'RELEASE_SETTING_UPDATED' } }), audits);
    });
  }
  for (const value of [false, true]) await check(`Save and reload release authorization ${value}`, async () => {
    const response = await request('/admin/settings', first, { requireReleaseAuthorization: value });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { requireReleaseAuthorization: value });
    assert.deepEqual(await (await request('/admin/settings', first)).json(), { requireReleaseAuthorization: value });
    const audit = await prisma.auditEvent.findFirstOrThrow({ where: { action: 'RELEASE_SETTING_UPDATED' }, orderBy: { id: 'desc' } });
    assert.equal(audit.userId, first.id); assert.equal(audit.details.requireReleaseAuthorization, value);
  });
  await check('Concurrent settings writes remain consistent with the audit', async () => {
    const responses = await Promise.all([false, true].map(value => request('/admin/settings', first, { requireReleaseAuthorization: value })));
    assert(responses.every(r => r.status === 200), responses.map(r => r.status).join(','));
    const final = await prisma.setting.findUniqueOrThrow({ where: { key: 'requireReleaseAuthorization' } });
    const audit = await prisma.auditEvent.findFirstOrThrow({ where: { action: 'RELEASE_SETTING_UPDATED' }, orderBy: { id: 'desc' } });
    assert.equal(final.value, audit.details.requireReleaseAuthorization);
    assert.equal(await prisma.auditEvent.count({ where: { action: 'RELEASE_SETTING_UPDATED', userId: first.id } }), 4);
  });
  if (isolated) {
  await check('Simultaneous mutual admin disabling leaves one active admin', async () => {
    const responses = await Promise.all([
      request(`/admin/users/${second.id}/status`, first, { isActive: false }, 'PATCH'),
      request(`/admin/users/${first.id}/status`, second, { isActive: false }, 'PATCH')
    ]);
    assert(responses.every(r => [200, 400, 401, 409].includes(r.status)), responses.map(r => r.status).join(','));
    assert.equal(responses.filter(r => r.status === 200).length, 1);
    assert.equal(await prisma.user.count({ where: { isActive: true, roles: { some: { role: { name: 'Super Admin' } } } } }), 1);
    assert.equal(await prisma.auditEvent.count({ where: { action: 'USER_DISABLED' } }), 1);
  });
  await check('Last active admin cannot disable their own account through HTTP', async () => {
    const remaining = await prisma.user.findFirstOrThrow({ where: { isActive: true, roles: { some: { role: { name: 'Super Admin' } } } } });
    const actor = remaining.id === first.id ? first : second;
    assert.equal((await request(`/admin/users/${remaining.id}/status`, actor, { isActive: false }, 'PATCH')).status, 400);
  });
  await check('Service rejects removal of the last active admin and preserves the record', async () => {
    const remaining = await prisma.user.findFirstOrThrow({ where: { isActive: true, roles: { some: { role: { name: 'Super Admin' } } } } });
    const other = remaining.id === first.id ? second : first;
    // Direct service call isolates this safeguard from the separate self-disable rule.
    await assert.rejects(() => setUserActive(remaining.id, false, other.id), error => error.status === 400 && /At least one active Super Admin/.test(error.message));
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: remaining.id } })).isActive, true);
  });
  }
} finally {
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  if (prisma) {
    if (!isolated) {
      if (originalSetting) await prisma.setting.upsert({ where: { key: originalSetting.key },
        create: { key: originalSetting.key, value: originalSetting.value }, update: { value: originalSetting.value } });
      else await prisma.setting.deleteMany({ where: { key: 'requireReleaseAuthorization' } });
      if (fixtureIds.length) await prisma.user.updateMany({ where: { id: { in: fixtureIds } },
        data: { isActive: false, sessionVersion: { increment: 1 } } });
    }
    await prisma.$disconnect();
  }
  // The random, verified schema contains only this run's disposable fixtures.
  if (created && /^cdrd_kms_qa_guard_[a-f0-9]{12}$/.test(schema)) await setup.$executeRawUnsafe(`DROP DATABASE \`${schema}\``);
  await setup.$disconnect();
  await writeFile('../docs/testing/admin-guard-results.json', JSON.stringify({ date: new Date().toISOString(),
    scope: isolated ? 'Disposable MySQL schema; settings and last-admin race checks.' : 'Existing QA schema; settings restored, fixtures retired, last-admin checks blocked.', results }, null, 2));
}
console.log(JSON.stringify({ total: results.length, failed: results.filter(r => r.status === 'Fail'), results }, null, 2));
process.exitCode = results.some(r => r.status === 'Fail') ? 1 : results.some(r => r.status === 'Blocked') ? 2 : 0;
