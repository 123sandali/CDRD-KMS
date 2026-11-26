import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
const database = new URL(process.env.MIGRATION_DATABASE_URL);
database.pathname = '/cdrd_kms_qa';
Object.assign(process.env, { DATABASE_URL: database.href, DB_NAME: 'cdrd_kms_qa', NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:5174', UPLOAD_DIR: './uploads/qa' });
const { prisma } = await import('../src/config/database.js');
const { login } = await import('../src/modules/auth/auth.service.js');
const { default: app } = await import('../src/app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}/api`;
const marker = `qa_assess_edge_${randomBytes(5).toString('hex')}`;
const results = [], accountIds = [];
async function check(name, run) {
  try { await run(); results.push({ check: name, status: 'Pass' }); }
  catch (error) { results.push({ check: name, status: 'Fail', details: error.message }); }
}
function request(path, user, body, method = body ? 'POST' : 'GET') {
  return fetch(base + path, { method, headers: { Cookie: user.cookie,
    ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
}
try {
  const wings = await prisma.wing.findMany({ where: { isActive: true }, take: 2 });
  assert.equal(wings.length, 2, 'Seed at least two active wings.');
  const category = await prisma.category.findFirstOrThrow({ where: { isActive: true } });
  const type = await prisma.publicationType.findFirstOrThrow();
  const roles = await prisma.role.findMany(), designations = await prisma.designation.findMany();
  const password = randomBytes(24).toString('hex'), passwordHash = await bcrypt.hash(password, 12);
  async function account(name, wingId = wings[0].id) {
    const user = await prisma.user.create({ data: { name: `QA ${name}`, username: `${marker}_${accountIds.length}`,
      passwordHash, mustChangePassword: false, wingId,
      designationId: designations.find(d => d.name === (name === 'Super Admin' ? 'Staff Officer I (SO I)' : name)).id,
      roles: { create: { roleId: roles.find(r => r.name === name).id } } } });
    accountIds.push(user.id);
    return { ...user, cookie: 'token=' + (await login(user.username, password)).token };
  }
  // Metadata-only documents exercise state transitions, not file rendering.
  async function paper(owner, wingId = wings[0].id, status = 'PENDING_REVIEW') {
    return prisma.publication.create({ data: { title: marker, abstract: 'QA sample.', year: 2026,
      ownerId: owner.id, wingId, categoryId: category.id, typeId: type.id, status,
      submittedAt: status === 'DRAFT' ? null : new Date(), authors: { create: { name: 'QA Author' } },
      attachments: { create: { fileName: 'QA metadata fixture.pdf', mimeType: 'application/pdf', size: 1 } } } });
  }
  const owner = await account('Intern');
  const wide = new Set(['Super Admin', 'Director General', 'Deputy Director', 'Chief Controller', 'Staff Officer I (SO I)']);
  for (const role of roles) {
    const actor = await account(role.name);
    const assessor = !['Intern', 'Research Officer'].includes(role.name);
    for (const sameWing of [true, false]) {
      await check(`${role.name}: ${sameWing ? 'own' : 'other'} wing review and claim`, async () => {
        const publication = await paper(owner, wings[sameWing ? 0 : 1].id);
        const expected = !assessor ? 403 : sameWing || wide.has(role.name) ? 200 : 404;
        assert.equal((await request(`/assessments/${publication.id}`, actor)).status, expected);
        assert.equal((await request(`/assessments/${publication.id}/claim`, actor, {})).status, expected);
        const saved = await prisma.publication.findUniqueOrThrow({ where: { id: publication.id } });
        assert.equal(saved.assignedAssessorId, expected === 200 ? actor.id : null);
      });
    }
    await check(`${role.name}: cannot review or claim own submission`, async () => {
      const own = await paper(actor);
      const expected = assessor ? 404 : 403;
      assert.equal((await request(`/assessments/${own.id}`, actor)).status, expected);
      assert.equal((await request(`/assessments/${own.id}/claim`, actor, {})).status, expected);
      assert.equal((await prisma.publication.findUniqueOrThrow({ where: { id: own.id } })).assignedAssessorId, null);
    });
  }
  for (const name of ['Wing Officer', 'Wing Head']) await check(`${name}: unassigned wing cannot open, claim or list submissions`, async () => {
    const actor = await account(name, null), publication = await paper(owner);
    assert.equal((await request(`/assessments/${publication.id}`, actor)).status, 404);
    assert.equal((await request(`/assessments/${publication.id}/claim`, actor, {})).status, 404);
    const response = await request('/assessments/queue', actor);
    assert.equal(response.status, 200); assert.equal((await response.json()).total, 0);
  });
  await check('Concurrent submission records one transition', async () => {
    const draft = await paper(owner, wings[0].id, 'DRAFT');
    const responses = await Promise.all([1, 2].map(() => request(`/publications/${draft.id}/submit`, owner, {})));
    assert.equal(responses.filter(r => r.status === 200).length, 1);
    assert(responses.every(r => [200, 403, 409].includes(r.status)), responses.map(r => r.status).join(','));
    assert.equal(await prisma.statusEvent.count({ where: { publicationId: draft.id, toStatus: 'PENDING_REVIEW' } }), 1);
  });
  await check('Authors-only save preserves metadata and returns updated authors', async () => {
    const draft = await paper(owner, wings[0].id, 'DRAFT');
    const response = await request(`/publications/${draft.id}`, owner, { authors: ['QA replacement author'] }, 'PATCH');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.abstract, 'QA sample.');
    assert.deepEqual(body.authors.map(a => a.name), ['QA replacement author']);
  });
  await check('Concurrent edit and submission preserve the final author data', async () => {
    const draft = await paper(owner, wings[0].id, 'DRAFT');
    const [edit, submit] = await Promise.all([
      request(`/publications/${draft.id}`, owner, { abstract: 'QA edited abstract', authors: ['QA edited author'] }, 'PATCH'),
      request(`/publications/${draft.id}/submit`, owner, {})
    ]);
    assert.equal(submit.status, 200); assert([200, 403, 409].includes(edit.status));
    const saved = await prisma.publication.findUniqueOrThrow({ where: { id: draft.id }, include: { authors: true } });
    assert.equal(saved.status, 'PENDING_REVIEW');
    assert.equal(saved.abstract, edit.status === 200 ? 'QA edited abstract' : 'QA sample.',
      JSON.stringify({ editStatus: edit.status, editBody: await edit.json(), savedAbstract: saved.abstract, authors: saved.authors }));
    assert.deepEqual(saved.authors.map(a => a.name), [edit.status === 200 ? 'QA edited author' : 'QA Author']);
  });
  await check('Conflicting simultaneous decisions save one decision and matching history', async () => {
    const actor = await account('Wing Officer'), publication = await paper(owner);
    assert.equal((await request(`/assessments/${publication.id}/claim`, actor, {})).status, 200);
    const responses = await Promise.all(['REJECT', 'REQUEST_CHANGES'].map(decision =>
      request(`/assessments/${publication.id}/decision`, actor, { decision, comment: 'QA race check.' })));
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
    const decisions = await prisma.assessment.findMany({ where: { publicationId: publication.id } });
    assert.equal(decisions.length, 1);
    const status = decisions[0].decision === 'REJECT' ? 'REJECTED' : 'CHANGES_REQUESTED';
    assert.equal((await prisma.publication.findUniqueOrThrow({ where: { id: publication.id } })).status, status);
    const events = await prisma.statusEvent.findMany({ where: { publicationId: publication.id } });
    assert.equal(events.length, 1); assert.equal(events[0].toStatus, status);
  });
} finally {
  if (accountIds.length) await prisma.user.updateMany({ where: { id: { in: accountIds } },
    data: { isActive: false, sessionVersion: { increment: 1 } } });
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await prisma.$disconnect();
  await writeFile('../docs/testing/assessment-edge-results.json', JSON.stringify({ date: new Date().toISOString(),
    scope: 'QA HTTP role/wing matrix and publication write races; document metadata fixtures only.', results }, null, 2));
}
console.log(JSON.stringify(results, null, 2));
process.exitCode = results.some(r => r.status === 'Fail') ? 1 : 0;
