import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';

// Every fixture and write stays in the dedicated QA database.
const database = new URL(process.env.MIGRATION_DATABASE_URL);
database.pathname = '/cdrd_kms_qa';
Object.assign(process.env, { DATABASE_URL: database.href, DB_NAME: 'cdrd_kms_qa',
  NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5174', UPLOAD_DIR: './uploads/qa' });
const { prisma } = await import('../src/config/database.js');
const { login } = await import('../src/modules/auth/auth.service.js');
const { default: app } = await import('../src/app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}/api`;
const marker = `qa_edge_${randomBytes(5).toString('hex')}`;
const results = [], fixtureIds = [], organizationIds = [];
async function check(name, run) {
  try { await run(); results.push({ check: name, status: 'Pass' }); }
  catch (error) { results.push({ check: name, status: 'Fail', details: error.message }); }
}
function request(path, cookie, body, method = body ? 'POST' : 'GET') {
  return fetch(base + path, { method, headers: { ...(cookie && { Cookie: cookie }),
    ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
}
try {
  const roles = await prisma.role.findMany();
  const designations = await prisma.designation.findMany();
  const wing = await prisma.wing.findFirstOrThrow({ where: { isActive: true } });
  const password = randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(password, 12);
  async function fixture(roleName, suffix) {
    const designation = designations.find(d => d.name === (roleName === 'Super Admin' ? 'Staff Officer I (SO I)' : roleName));
    const user = await prisma.user.create({ data: { name: `${marker} ${suffix}`, username: `${marker}_${suffix}`,
      passwordHash, designationId: designation.id, wingId: wing.id, mustChangePassword: false,
      roles: { create: { roleId: roles.find(r => r.name === roleName).id } } } });
    fixtureIds.push(user.id);
    return { ...user, cookie: 'token=' + (await login(user.username, password)).token };
  }
  const admin = await fixture('Super Admin', 'admin');
  const staff = [];
  for (const role of roles.filter(r => r.name !== 'Super Admin')) {
    const actor = await fixture(role.name, `role_${role.id}`);
    staff.push(actor);
    for (const [path, body, method] of [
      ['/admin/users', { name: 'Blocked QA account' }, 'POST'],
      [`/admin/users/${admin.id}/status`, { isActive: false }, 'PATCH'],
      ['/admin/organization/wings', { name: `${marker}_blocked`, isActive: true }, 'POST']
    ]) await check(`${role.name} cannot write ${path}`, async () => {
      assert.equal((await request(path, actor.cookie, body, method)).status, 403);
      assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).isActive, true);
    });
  }
  for (const designation of designations.filter(d => roles.some(r => r.name === d.name) && d.name !== 'Super Admin')) {
    await check(`Create and edit map designation ${designation.name} to its role`, async () => {
      const response = await request('/admin/users', admin.cookie, { name: 'QA designation account',
        username: `${marker}_mapped_${designation.id}`, password, designationId: designation.id, wingId: wing.id });
      assert.equal(response.status, 201);
      const created = await response.json(); fixtureIds.push(created.id);
      async function assigned() {
        return (await prisma.userRole.findMany({ where: { userId: created.id }, include: { role: true } })).map(r => r.role.name);
      }
      assert.deepEqual(await assigned(), [designation.name]);
      const edited = await request(`/admin/users/${created.id}`, admin.cookie,
        { name: 'QA mapped edit', designationId: designation.id, wingId: null }, 'PUT');
      assert.equal(edited.status, 200); assert.deepEqual(await assigned(), [designation.name]);
      const saved = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
      assert.equal(saved.wingId, null); assert.equal(saved.mustChangePassword, true);
    });
  }
  const inactiveWing = await prisma.wing.create({ data: { name: `${marker}_inactive`, isActive: false } });
  organizationIds.push(['wing', inactiveWing.id]);
  const target = staff[0];
  await check('Inactive wing cannot be assigned and failed edit preserves the account', async () => {
    const before = await prisma.user.findUniqueOrThrow({ where: { id: target.id } });
    assert.equal((await request(`/admin/users/${target.id}`, admin.cookie,
      { name: 'Must not persist', designationId: target.designationId, wingId: inactiveWing.id }, 'PUT')).status, 400);
    assert.deepEqual(await prisma.user.findUniqueOrThrow({ where: { id: target.id } }), before);
  });
  for (const kind of ['wings', 'categories']) {
    await check(`Duplicate ${kind} name is rejected without duplicate rows`, async () => {
      const payload = { name: `${marker}_${kind}`, isActive: true };
      const first = await request('/admin/organization/' + kind, admin.cookie, payload);
      assert.equal(first.status, 201);
      const item = await first.json();
      const model = kind === 'wings' ? 'wing' : 'category'; organizationIds.push([model, item.id]);
      assert.equal((await request('/admin/organization/' + kind, admin.cookie, payload)).status, 409);
      assert.equal(await prisma[model].count({ where: { name: payload.name } }), 1);
    });
  }
  await check('Concurrent account edits keep designation and role consistent', async () => {
    const choices = designations.filter(d => ['Intern', 'Research Officer'].includes(d.name));
    assert.equal(choices.length, 2);
    const responses = await Promise.all(choices.map(d => request(`/admin/users/${target.id}`, admin.cookie,
      { name: `QA concurrent ${d.id}`, designationId: d.id, wingId: wing.id }, 'PUT')));
    assert(responses.every(r => [200, 409].includes(r.status)), responses.map(r => r.status).join(','));
    assert(responses.some(r => r.status === 200));
    const final = await prisma.user.findUniqueOrThrow({ where: { id: target.id },
      include: { designation: true, roles: { include: { role: true } } } });
    assert.equal(final.name, `QA concurrent ${final.designationId}`);
    assert.deepEqual(final.roles.map(r => r.role.name), [final.designation.name]);
    const events = await prisma.auditEvent.findMany({ where: { userId: admin.id, action: 'USER_UPDATED' } });
    assert.equal(events.filter(e => e.details.updatedUserId === target.id).length, responses.filter(r => r.status === 200).length);
  });
  await check('Repeated disable requests invalidate sessions without duplicate disable events', async () => {
    const responses = await Promise.all([1, 2].map(() => request(`/admin/users/${target.id}/status`, admin.cookie, { isActive: false }, 'PATCH')));
    assert(responses.every(r => [200, 409].includes(r.status)), responses.map(r => r.status).join(','));
    assert.equal((await request('/auth/me', target.cookie)).status, 401);
    const events = await prisma.auditEvent.findMany({ where: { userId: admin.id, action: 'USER_DISABLED' } });
    assert.equal(events.filter(e => e.details.updatedUserId === target.id).length, 1);
  });
} finally {
  // Retain evidence, but retire all credentials and reference options made by this suite.
  if (fixtureIds.length) await prisma.user.updateMany({ where: { id: { in: fixtureIds } },
    data: { isActive: false, sessionVersion: { increment: 1 } } });
  for (const [model, id] of organizationIds) await prisma[model].update({ where: { id }, data: { isActive: false } });
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await prisma.$disconnect();
  await writeFile('../docs/testing/role-edge-results.json', JSON.stringify({ date: new Date().toISOString(),
    scope: 'QA HTTP role boundaries, designation mapping and concurrent account writes. Last-active-admin race remains pending.', results }, null, 2));
}
console.log(JSON.stringify(results, null, 2));
process.exitCode = results.some(r => r.status === 'Fail') ? 1 : 0;
