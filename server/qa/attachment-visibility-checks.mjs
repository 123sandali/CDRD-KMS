import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import bcrypt from 'bcryptjs';

// Test only isolated QA records. Never change real accounts or their permissions.
const database = new URL(process.env.MIGRATION_DATABASE_URL);
database.pathname = '/cdrd_kms_qa';
Object.assign(process.env, { DATABASE_URL: database.href, MIGRATION_DATABASE_URL: database.href,
  DB_NAME: 'cdrd_kms_qa', NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5174', UPLOAD_DIR: './uploads/qa' });
const migration = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env: process.env, encoding: 'utf8' });
if (migration.status !== 0) throw new Error(migration.stderr || 'QA migration failed');
const { prisma } = await import('../src/config/database.js');
const { login } = await import('../src/modules/auth/auth.service.js');
const { removeStoredFile } = await import('../src/modules/attachments/storage.service.js');
const { getAttachment } = await import('../src/modules/attachments/attachment.service.js');
const { default: app } = await import('../src/app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}/api`;
const users = []; const publications = []; let checks = 0;
const check = (actual, expected) => { assert.equal(actual, expected); checks++; };
async function request(path, user, method = 'GET', body) {
  return fetch(base + path, { method, headers: { ...(user && { Cookie: user.cookie }),
    ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
  body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
}
try {
  const wing = await prisma.wing.findFirst({ where: { isActive: true } });
  const category = await prisma.category.findFirst({ where: { isActive: true } });
  const type = await prisma.publicationType.findFirst();
  const password = randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(password, 12);
  async function account(roleName) {
    const designation = await prisma.designation.findUnique({ where: { name: roleName === 'Super Admin' ? 'Staff Officer I (SO I)' : roleName } });
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    const created = await prisma.user.create({ data: { username: 'qa_audience_' + randomBytes(8).toString('hex'), name: 'Attachment audience QA',
      designationId: designation.id, wingId: wing.id, passwordHash, mustChangePassword: false, roles: { create: { roleId: role.id } } } });
    users.push(created.id);
    return { ...created, roleName, cookie: 'token=' + (await login(created.username, password)).token };
  }
  const owner = await account('Intern'); const intern = await account('Intern');
  const ro = await account('Research Officer'); const officer = await account('Wing Officer'); const admin = await account('Super Admin');
  const titleMarker = 'Audience QA ' + randomBytes(8).toString('hex');
  async function draft() {
    const response = await request('/publications', owner, 'POST', { title: titleMarker, abstract: 'Temporary isolated access checks.',
      year: 2026, wingId: wing.id, categoryId: category.id, typeId: type.id, authors: ['QA Author'] });
    check(response.status, 201); const data = await response.json(); publications.push(data.id); return data.id;
  }
  const id = await draft(); const otherId = await draft(); const path = `/publications/${id}`;
  const source = await readFile('qa/library-checks.mjs', 'utf8');
  const pdf = Buffer.from(source.match(/const pdf=Buffer.from\('([^']+)','base64'\)/)[1], 'base64');
  const png = await readFile('../client/src/assets/sidebar-logo.png');
  async function upload(kind, name, bytes, visibility) {
    const form = new FormData(); form.append('file', new Blob([bytes]), name); form.append('kind', kind);
    if (kind === 'SUPPORTING') form.append('title', name);
    if (visibility !== undefined) form.append('visibility', visibility);
    return request(path + '/attachments', owner, 'POST', form);
  }
  check((await upload('MAIN', 'paper.pdf', pdf, 'ADMIN_ONLY')).status, 400);
  check((await upload('SUPPORTING', 'invalid.pdf', pdf, 'UNKNOWN')).status, 400);
  const mainResponse = await upload('MAIN', 'main.pdf', pdf); check(mainResponse.status, 201);
  const main = await mainResponse.json(); check(main.visibility, 'ALL');
  const files = [];
  for (const visibility of ['ALL', 'HIDE_INTERNS', 'HIDE_INTERNS_AND_RO', 'ADMIN_ONLY']) {
    for (const [ext, bytes] of [['pdf', pdf], ['png', png]]) {
      const response = await upload('SUPPORTING', `${visibility}.${ext}`, bytes, visibility);
      check(response.status, 201); const file = await response.json(); check(file.visibility, visibility); files.push(file);
    }
  }
  const resources = [];
  for (const visibility of ['ALL', 'HIDE_INTERNS', 'HIDE_INTERNS_AND_RO', 'ADMIN_ONLY']) {
    for (const [endpoint, body] of [
      ['youtube', { url: 'https://youtu.be/dQw4w9WgXcQ', title: `Video ${visibility}` }],
      ['links', { kind: 'GITHUB', url: `https://github.com/example/${visibility}`, title: `Source ${visibility}` }],
      ['links', { kind: 'LINK', url: `https://example.org/${visibility}`, title: `Link ${visibility}` }],
      ['datasets', { path: `research-vm:/data/${visibility}`, title: `Dataset ${visibility}` }]
    ]) {
      const response = await request(`${path}/attachments/${endpoint}`, owner, 'POST', { ...body, visibility });
      check(response.status, 201); const resource = await response.json(); check(resource.visibility, visibility); resources.push(resource);
      check((await request(`${path}/attachments/${endpoint}`, owner, 'POST', { ...body, visibility: 'UNKNOWN' })).status, 400);
    }
  }
  const patchPath = fileId => `${path}/attachments/${fileId}/visibility`;
  check((await request(patchPath(files[0].id), null, 'PATCH', { visibility: 'ADMIN_ONLY' })).status, 401);
  check((await request(patchPath(files[0].id), intern, 'PATCH', { visibility: 'ADMIN_ONLY' })).status, 404);
  check((await request(`/publications/${otherId}/attachments/${files[0].id}/visibility`, owner, 'PATCH', { visibility: 'ADMIN_ONLY' })).status, 404);
  check((await request(patchPath(main.id), owner, 'PATCH', { visibility: 'ADMIN_ONLY' })).status, 400);
  check((await request(patchPath(files[0].id), owner, 'PATCH', { visibility: 'UNKNOWN' })).status, 400);
  check((await request(patchPath(files[0].id), owner, 'PATCH', { visibility: 'ALL', isMainPaper: true })).status, 400);
  const changed = await request(patchPath(files[0].id), owner, 'PATCH', { visibility: 'ADMIN_ONLY' }); check(changed.status, 200);
  check((await changed.json()).visibility, 'ADMIN_ONLY');
  check((await request(patchPath(files[0].id), owner, 'PATCH', { visibility: 'ALL' })).status, 200);
  check(await prisma.auditEvent.count({ where: { userId: owner.id, action: 'ATTACHMENT_VISIBILITY_UPDATED' } }), 2);
  for (const resource of resources) {
    const changedResource = await request(patchPath(resource.id), owner, 'PATCH', { visibility: 'ADMIN_ONLY' }); check(changedResource.status, 200);
    check((await changedResource.json()).visibility, 'ADMIN_ONLY');
    check((await request(patchPath(resource.id), owner, 'PATCH', { visibility: resource.visibility })).status, 200);
  }
  const datasetResponse = await request(path + '/attachments/datasets', owner, 'POST', { path: 'vm:/data/project' }); check(datasetResponse.status, 201);
  const dataset = await datasetResponse.json();
  check((await request(patchPath(dataset.id), owner, 'PATCH', { visibility: 'ALL' })).status, 200);

  const adminPath = `/admin/publication-data-visibility/${id}`;
  const suggestionsPath = '/admin/publication-data-visibility/suggestions';
  check((await request(suggestionsPath, null)).status, 401);
  check((await request(suggestionsPath, intern)).status, 403);
  check((await request(adminPath, intern)).status, 403);
  const emptySuggestions = await request(suggestionsPath, admin); check(emptySuggestions.status, 200); check((await emptySuggestions.json()).length, 0);
  check((await (await request(suggestionsPath + '?search=a', admin)).json()).length, 0);
  const suggestionsResponse = await request(suggestionsPath + '?search=' + encodeURIComponent(titleMarker), admin); check(suggestionsResponse.status, 200);
  const suggestions = await suggestionsResponse.json();
  check(suggestions.some(item => item.id === id), true); check(suggestions.length <= 8, true);
  check('attachments' in suggestions[0], false);
  const selectedResponse = await request(adminPath, admin); check(selectedResponse.status, 200);
  const selectedData = await selectedResponse.json();
  check(selectedData.attachments.length, files.length + resources.length + 1);
  check(selectedData.attachments.some(item => item.id === main.id), false);
  check(selectedData.attachments.some(item => item.id === files[6].id), true);
  check(selectedData.attachments.every(item => !('storageKey' in item)), true);
  const adminContentPath = attachmentId => `${adminPath}/attachments/${attachmentId}/content`;
  check((await request(adminContentPath(files[0].id), intern)).status, 403);
  check((await request(adminContentPath(main.id), admin)).status, 404);
  check((await request(`/admin/publication-data-visibility/${otherId}/attachments/${files[0].id}/content`, admin)).status, 404);
  const draftContent = await request(adminContentPath(files[0].id), admin); check(draftContent.status, 200);
  check(draftContent.headers.get('cache-control'), 'private, no-store'); check(draftContent.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await draftContent.arrayBuffer()), pdf); checks++;
  const adminSave = (items, user = admin) => request(adminPath, user, 'PUT', { items });
  const change = (file, visibility, expectedVisibility = file.visibility) => ({ id: file.id, visibility, expectedVisibility });
  check((await adminSave([change(files[0], 'ADMIN_ONLY')], intern)).status, 403);
  check((await adminSave([change(main, 'ADMIN_ONLY')])).status, 400);
  check((await adminSave([change(files[0], 'UNKNOWN')])).status, 400);
  check((await adminSave([change(files[0], 'ADMIN_ONLY'), change(files[0], 'ADMIN_ONLY')])).status, 400);
  check((await adminSave([])).status, 400);
  const adminSaved = await adminSave([change(files[0], 'ADMIN_ONLY'), change(dataset, 'HIDE_INTERNS')]); check(adminSaved.status, 200);
  check((await adminSaved.json()).find(item => item.id === files[0].id).visibility, 'ADMIN_ONLY');
  check((await adminSave([change(files[0], 'HIDE_INTERNS')])).status, 409);
  const beforeRollback = await prisma.auditEvent.count({ where: { userId: admin.id, action: 'ATTACHMENT_VISIBILITY_UPDATED' } });
  check((await adminSave([change(files[1], 'ADMIN_ONLY'), change(files[0], 'ALL')])).status, 409);
  check((await prisma.attachment.findUnique({ where: { id: files[1].id } })).visibility, 'ALL');
  check(await prisma.auditEvent.count({ where: { userId: admin.id, action: 'ATTACHMENT_VISIBILITY_UPDATED' } }), beforeRollback);
  check((await adminSave([change(files[0], 'ALL', 'ADMIN_ONLY'), change(dataset, 'ALL', 'HIDE_INTERNS')])).status, 200);
  check((await request(path + '/submit', owner, 'POST', {})).status, 200);
  check((await request(patchPath(files[0].id), owner, 'PATCH', { visibility: 'ADMIN_ONLY' })).status, 403);
  const review = await request(`/assessments/${id}`, officer); check(review.status, 200);
  check((await review.json()).attachments.length, files.length + resources.length + 2);
  check((await request(`/attachments/${files.at(-1).id}/content`, officer)).status, 200);
  await prisma.publication.update({ where: { id }, data: { status: 'PUBLISHED' } });
  check((await adminSave([change(files[0], 'HIDE_INTERNS')])).status, 200);
  check((await request(`/publications/library/${id}`, intern)).status, 200);
  check((await (await request(`/publications/library/${id}`, intern)).json()).attachments.some(file => file.id === files[0].id), false);
  check((await adminSave([change(files[0], 'ALL', 'HIDE_INTERNS')])).status, 200);
  const visible = (user, file) => user === owner || user === admin || file.visibility === 'ALL' ||
    (file.visibility === 'HIDE_INTERNS' && user !== intern) || (file.visibility === 'HIDE_INTERNS_AND_RO' && user === officer);
  for (const user of [owner, intern, ro, officer, admin]) {
    const response = await request(`/publications/library/${id}`, user); check(response.status, 200);
    const library = await response.json();
    check(library.attachments.some(file => file.id === main.id), true);
    check(library.attachments.some(file => file.id === dataset.id), true);
    for (const resource of resources) check(library.attachments.some(item => item.id === resource.id), visible(user, resource));
    for (const file of files) {
      const allowed = visible(user, file);
      check(library.attachments.some(item => item.id === file.id), allowed);
      check((await request(`/attachments/${file.id}/content`, user)).status, allowed ? 200 : 404);
      check((await request(`/attachments/${file.id}/content?download=true`, user)).status, allowed ? 200 : 404);
      if (!allowed && file.mimeType === 'application/pdf')
        check((await request(`/attachments/${file.id}/preview?page=1`, user)).status, 404);
    }
  }
  // Check permitted preview access without spending time rendering every PDF page.
  const adminPrincipal = { ...admin, permissions: ['publication:read', 'publication:download', 'admin:access'], roles: [{ role: { name: 'Super Admin' } }] };
  check((await getAttachment(files[6].id, adminPrincipal, { preview: true })).file.id, files[6].id);
  await prisma.accessRule.create({ data: { publicationId: id, allowDownload: false } });
  check((await request(`/attachments/${files[0].id}/content`, ro)).status, 403);
  check((await request(`/attachments/${files[6].id}/content`, intern)).status, 404);
  await prisma.accessRule.update({ where: { publicationId: id }, data: { isShown: false } });
  check((await request(`/publications/library/${id}`, admin)).status, 404);
  check((await request(`/attachments/${files[6].id}/content`, admin)).status, 404);
  check((await request(`/attachments/${files[6].id}/preview?page=1`, admin)).status, 404);
  check((await request(adminPath, admin)).status, 200);
  check((await request(adminContentPath(files[6].id), admin)).status, 200);
  console.log(`${checks} supporting-file audience API, direct-access, preview and workflow checks passed.`);
} finally {
  const attachments = await prisma.attachment.findMany({ where: { publicationId: { in: publications } } });
  await prisma.$transaction([
    prisma.attachment.deleteMany({ where: { publicationId: { in: publications } } }),
    prisma.statusEvent.deleteMany({ where: { publicationId: { in: publications } } }),
    prisma.accessRule.deleteMany({ where: { publicationId: { in: publications } } }),
    prisma.publicationAuthor.deleteMany({ where: { publicationId: { in: publications } } }),
    prisma.publication.deleteMany({ where: { id: { in: publications } } }),
    prisma.auditEvent.deleteMany({ where: { userId: { in: users } } }),
    prisma.userRole.deleteMany({ where: { userId: { in: users } } }), prisma.user.deleteMany({ where: { id: { in: users } } })
  ]);
  for (const file of attachments) if (file.storageKey) await removeStoredFile(file.storageKey);
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await prisma.$disconnect();
}
