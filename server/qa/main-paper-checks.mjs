import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import bcrypt from 'bcryptjs';
import AdmZip from 'adm-zip';

// Use only the isolated QA database and remove this run's records and files afterward.
const database = new URL(process.env.MIGRATION_DATABASE_URL);
database.pathname = '/cdrd_kms_qa';
Object.assign(process.env, { DATABASE_URL: database.href, MIGRATION_DATABASE_URL: database.href,
  DB_NAME: 'cdrd_kms_qa', NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5174', UPLOAD_DIR: './uploads/qa' });
const migrated = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env: process.env, encoding: 'utf8' });
if (migrated.status !== 0) throw new Error(migrated.stderr || 'QA migration failed');
const { prisma } = await import('../src/config/database.js');
const { login } = await import('../src/modules/auth/auth.service.js');
const { removeStoredFile } = await import('../src/modules/attachments/storage.service.js');
const { default: app } = await import('../src/app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}/api`;
const accounts = []; let publicationId; let checks = 0;
const check = (actual, expected) => { assert.equal(actual, expected); checks++; };
const docx = new AdmZip();
docx.addFile('[Content_Types].xml', Buffer.from('<Types><Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'));
docx.addFile('word/document.xml', Buffer.from('<document/>'));
const paper = docx.toBuffer();

async function request(path, cookie, method = 'GET', body) {
  return fetch(base + path, { method, headers: { Cookie: cookie,
    ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
  body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
}
try {
  const designation = await prisma.designation.findUnique({ where: { name: 'Intern' } });
  const role = await prisma.role.findUnique({ where: { name: 'Intern' } });
  const wing = await prisma.wing.findFirst({ where: { isActive: true } });
  const category = await prisma.category.findFirst({ where: { isActive: true } });
  const type = await prisma.publicationType.findFirst();
  const password = randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(password, 12);
  const cookies = [];
  for (let i = 0; i < 2; i++) {
    const user = await prisma.user.create({ data: { username: 'qa_paper_' + randomBytes(8).toString('hex'),
      name: 'Main paper check', passwordHash, mustChangePassword: false, designationId: designation.id,
      wingId: wing.id, roles: { create: { roleId: role.id } } } });
    accounts.push(user.id); cookies.push('token=' + (await login(user.username, password)).token);
  }
  const created = await request('/publications', cookies[0], 'POST', { title: 'One main paper check',
    abstract: 'Temporary isolated attachment verification.', year: 2026,
    wingId: wing.id, categoryId: category.id, typeId: type.id, authors: ['QA Author'] });
  check(created.status, 201); publicationId = (await created.json()).id;
  const path = `/publications/${publicationId}`;
  async function upload(kind, title, cookie = cookies[0], name = 'paper.docx', bytes = paper) {
    const form = new FormData(); form.append('file', new Blob([bytes]), name);
    if (kind) form.append('kind', kind);
    if (title !== undefined) form.append('title', title);
    return request(path + '/attachments', cookie, 'POST', form);
  }
  const list = async () => (await request(path + '/attachments', cookies[0])).json();
  const datasetEndpoint = path + '/attachments/datasets';
  const datasetPath = 'research-vm:/srv/datasets/project with spaces';
  check((await request(datasetEndpoint, '', 'POST', { path: datasetPath })).status, 401);
  check((await request(datasetEndpoint, cookies[1], 'POST', { path: datasetPath })).status, 404);
  for (const invalid of [
    { path: '' }, { path: '   ' }, { path: 'a'.repeat(2049) }, { path: 'server:/data\n/private' },
    { path: 'server:/data\0' }, { path: datasetPath, title: 'x'.repeat(192) },
    { path: datasetPath, storageKey: 'not-allowed' }
  ]) check((await request(datasetEndpoint, cookies[0], 'POST', invalid)).status, 400);
  const datasetResponse = await request(datasetEndpoint, cookies[0], 'POST', { path: ` ${datasetPath} `, title: ' Training dataset ' });
  check(datasetResponse.status, 201);
  const dataset = await datasetResponse.json();
  check(dataset.datasetPath, datasetPath); check(dataset.fileName, 'Training dataset'); check(dataset.isMainPaper, false);
  check('storageKey' in dataset, false);
  check((await request(`/attachments/${dataset.id}/content`, cookies[0])).status, 404);
  const windowsPath = String.raw`\\research-vm\datasets\project`;
  const windowsResponse = await request(datasetEndpoint, cookies[0], 'POST', { path: windowsPath });
  check(windowsResponse.status, 201);
  const windowsDataset = await windowsResponse.json();
  check(windowsDataset.datasetPath, windowsPath); check(windowsDataset.fileName, 'Dataset location');
  check((await list()).find(file => file.id === dataset.id).datasetPath, datasetPath);
  const png = await readFile('../client/src/assets/sidebar-logo.png');
  check((await upload('SUPPORTING', undefined, cookies[0], 'figure.png', png)).status, 400);
  check((await upload('IMAGE', undefined, cookies[0], 'figure.png', png)).status, 400);
  check((await upload('MAIN', 'Figure', cookies[0], 'figure.png', png)).status, 400);
  const imageResponse = await upload('SUPPORTING', 'Research diagram', cookies[0], 'figure.png', png);
  check(imageResponse.status, 201);
  const image = await imageResponse.json();
  check(image.title, 'Research diagram'); check(image.mimeType, 'image/png'); check(image.isMainPaper, false);
  const imageContent = await request(`/attachments/${image.id}/content`, cookies[0]);
  check(imageContent.status, 200);
  assert.deepEqual(Buffer.from(await imageContent.arrayBuffer()), png); checks++;
  check((await request(`/attachments/${image.id}/content`, cookies[1])).status, 404);
  check((await upload('SUPPORTING')).status, 400);
  check((await upload('SUPPORTING', '   ')).status, 400);
  check((await upload('SUPPORTING', 'x'.repeat(192))).status, 400);
  check((await upload('INVALID', 'Title')).status, 400);
  const supportResponse = await upload('SUPPORTING', 'Experiment results');
  check(supportResponse.status, 201);
  const support = await supportResponse.json();
  check(support.title, 'Experiment results'); check(support.fileName, 'paper.docx'); check(support.isMainPaper, false);
  const supportPdfResponse = await upload('SUPPORTING', 'Appendix', cookies[0], 'appendix.pdf', Buffer.from('%PDF-1.4\n%%EOF'));
  check(supportPdfResponse.status, 201); const supportPdf = await supportPdfResponse.json();
  check((await request(path + '/submit', cookies[0], 'POST', {})).status, 400);
  check((await upload('MAIN', undefined, cookies[0], 'notes.txt', Buffer.from('Notes'))).status, 400);
  check((await upload('MAIN', undefined, cookies[1])).status, 404);
  const firstResponse = await upload('MAIN'); check(firstResponse.status, 201);
  const first = await firstResponse.json(); check(first.isMainPaper, true);
  const secondResponse = await upload('MAIN'); check(secondResponse.status, 201);
  const second = await secondResponse.json();
  check((await list()).filter(file => file.isMainPaper).length, 1);
  check((await list()).some(file => file.id === first.id), false);
  check((await request(`/attachments/${first.id}/content`, cookies[0])).status, 404);
  check((await prisma.attachment.findUnique({ where: { id: first.id } })).isSuperseded, true);
  check((await request(`/attachments/${support.id}/content`, cookies[0])).status, 200);
  check((await upload('MAIN', undefined, cookies[0], 'fake.pdf', Buffer.from('not PDF'))).status, 400);
  check((await list()).find(file => file.isMainPaper).id, second.id);
  const concurrent = await Promise.all([upload('MAIN'), upload('MAIN')]);
  for (const result of concurrent) check(result.status, 201);
  const current = await list(); check(current.filter(file => file.isMainPaper).length, 1);
  check(current.filter(file => !file.isMainPaper).length, 5);
  check((await upload(undefined)).status, 201); // Previous clients also replace, rather than add, a main paper.
  check((await list()).filter(file => file.isMainPaper).length, 1);
  const content = await request(`/attachments/${support.id}/content`, cookies[0]);
  check(content.headers.get('content-disposition').includes('paper.docx'), true);
  assert.deepEqual(Buffer.from(await content.arrayBuffer()), paper); checks++;
  check((await request(path + '/submit', cookies[0], 'POST', {})).status, 200);
  check((await upload('MAIN')).status, 403);
  check((await upload('SUPPORTING', 'Late attachment')).status, 403);
  check((await request(datasetEndpoint, cookies[0], 'POST', { path: datasetPath })).status, 403);
  await prisma.publication.update({ where: { id: publicationId }, data: { status: 'PUBLISHED' } });
  const reader = await request(`/publications/library/${publicationId}`, cookies[1]); check(reader.status, 200);
  const library = await reader.json();
  check(library.attachments.find(file => file.id === support.id).title, 'Experiment results');
  check(library.attachments.filter(file => file.isMainPaper).length, 1);
  check(library.attachments.some(file => file.id === supportPdf.id), true);
  check(library.attachments.find(file => file.id === image.id).title, 'Research diagram');
  check(library.attachments.find(file => file.id === dataset.id).datasetPath, datasetPath);
  await prisma.accessRule.create({ data: { publicationId, allowDownload: false } });
  check((await request(`/attachments/${support.id}/content`, cookies[1])).status, 403);
  check((await request(`/attachments/${image.id}/content`, cookies[1])).status, 403);
  await prisma.accessRule.update({ where: { publicationId }, data: { isShown: false } });
  check((await request(`/publications/library/${publicationId}`, cookies[1])).status, 404);
  console.log(`${checks} main-paper, supporting-title, replacement and permission checks passed.`);
} finally {
  if (publicationId) {
    const attachments = await prisma.attachment.findMany({ where: { publicationId } });
    await prisma.$transaction([
      prisma.attachment.deleteMany({ where: { publicationId } }), prisma.statusEvent.deleteMany({ where: { publicationId } }),
      prisma.accessRule.deleteMany({ where: { publicationId } }), prisma.publicationAuthor.deleteMany({ where: { publicationId } }),
      prisma.publication.delete({ where: { id: publicationId } })
    ]);
    for (const file of attachments) if (file.storageKey) await removeStoredFile(file.storageKey);
  }
  await prisma.auditEvent.deleteMany({ where: { userId: { in: accounts } } });
  await prisma.userRole.deleteMany({ where: { userId: { in: accounts } } });
  await prisma.user.deleteMany({ where: { id: { in: accounts } } });
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await prisma.$disconnect();
}
