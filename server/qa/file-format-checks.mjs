import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes, createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import bcrypt from 'bcryptjs';

const databaseUrl = new URL(process.env.MIGRATION_DATABASE_URL);
databaseUrl.pathname = '/cdrd_kms_qa';
Object.assign(process.env, {
  DATABASE_URL: databaseUrl.href, DB_NAME: 'cdrd_kms_qa', NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:5174', UPLOAD_DIR: './uploads/qa'
});
const { prisma } = await import('../src/config/database.js');
const { login } = await import('../src/modules/auth/auth.service.js');
const { default: app } = await import('../src/app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = 'http://127.0.0.1:' + server.address().port + '/api';
const results = [];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const fixtureDir = './uploads/qa/fixtures';
// Small generated fixtures make the runner repeatable without private documents.
const fixtureData = {
  "qa-browser.pdf": "JVBERi0xLjMKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMSAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0NvbnRlbnRzIDggMCBSIC9NZWRpYUJveCBbIDAgMCA1OTUuMjc1NiA4NDEuODg5OCBdIC9QYXJlbnQgNyAwIFIgL1Jlc291cmNlcyA8PAovRm9udCAxIDAgUiAvUHJvY1NldCBbIC9QREYgL1RleHQgL0ltYWdlQiAvSW1hZ2VDIC9JbWFnZUkgXQo+PiAvUm90YXRlIDAgL1RyYW5zIDw8Cgo+PiAKICAvVHlwZSAvUGFnZQo+PgplbmRvYmoKNCAwIG9iago8PAovQ29udGVudHMgOSAwIFIgL01lZGlhQm94IFsgMCAwIDU5NS4yNzU2IDg0MS44ODk4IF0gL1BhcmVudCA3IDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iago1IDAgb2JqCjw8Ci9QYWdlTW9kZSAvVXNlTm9uZSAvUGFnZXMgNyAwIFIgL1R5cGUgL0NhdGFsb2cKPj4KZW5kb2JqCjYgMCBvYmoKPDwKL0F1dGhvciAoYW5vbnltb3VzKSAvQ3JlYXRpb25EYXRlIChEOjIwMjYxMTI1MTQyMTM5KzA1JzAwJykgL0NyZWF0b3IgKGFub255bW91cykgL0tleXdvcmRzICgpIC9Nb2REYXRlIChEOjIwMjYxMTI1MTQyMTM5KzA1JzAwJykgL1Byb2R1Y2VyIChSZXBvcnRMYWIgUERGIExpYnJhcnkgLSBcKG9wZW5zb3VyY2VcKSkgCiAgL1N1YmplY3QgKHVuc3BlY2lmaWVkKSAvVGl0bGUgKHVudGl0bGVkKSAvVHJhcHBlZCAvRmFsc2UKPj4KZW5kb2JqCjcgMCBvYmoKPDwKL0NvdW50IDIgL0tpZHMgWyAzIDAgUiA0IDAgUiBdIC9UeXBlIC9QYWdlcwo+PgplbmRvYmoKOCAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCAxOTIKPj4Kc3RyZWFtCkdhclcxXSswRVgmNExyW2lnKz89YXEtc0YnczNGTzNeOWpPVUw3SVEwR2FaJG1tcGwpRWYza2Q2TzRkL2Y9TVpfMUlga3I3R25oLTJES0g5LG1SZEBJSWAxZm8mS0A+LFUiTXAmNnRzPVNZPEgmPm1UYF1UdWBlVF1eY282W1YjWDZfJilVNlg4UzdKQz9fa1ZobjNRcVxWIU1URTBYTXBDOVhcQTg5WkwkQnVNdF9fcFBKQVNJQyozYnJbdDR+PmVuZHN0cmVhbQplbmRvYmoKOSAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCAxOTIKPj4Kc3RyZWFtCkdhclcxXSswRVgmNExyW2lnKz89YXEtc0YnczNGTzNeOWpPVUw3SVEwR2FaJG1tcGwpRWYza2Q2TzRkL2Y9TVpfMUlga3I3R25oLTJES0g5LG1SZEBJSWAxZm8mS0A+LFUiTXAmNnRzPVNZPEgmPm1UYF1UdWBlVF1eY282W1YlblUjQEc5IVk0YllvWC8zOktKK0srY2pwaWxDX0dzcF1YMjFbTSwySykvVV9WWG8kcUlBTEY+PS1pYyowNlV+PmVuZHN0cmVhbQplbmRvYmoKeHJlZgowIDEwCjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDA2MSAwMDAwMCBuIAowMDAwMDAwMDkyIDAwMDAwIG4gCjAwMDAwMDAxOTkgMDAwMDAgbiAKMDAwMDAwMDQwMiAwMDAwMCBuIAowMDAwMDAwNjA1IDAwMDAwIG4gCjAwMDAwMDA2NzMgMDAwMDAgbiAKMDAwMDAwMDkzNCAwMDAwMCBuIAowMDAwMDAwOTk5IDAwMDAwIG4gCjAwMDAwMDEyODEgMDAwMDAgbiAKdHJhaWxlcgo8PAovSUQgCls8YTBkNjIyNzA4YjU4ZTJkN2EzYzMxZjUzNDhmYzM1MDg+PGEwZDYyMjcwOGI1OGUyZDdhM2MzMWY1MzQ4ZmMzNTA4Pl0KJSBSZXBvcnRMYWIgZ2VuZXJhdGVkIFBERiBkb2N1bWVudCAtLSBkaWdlc3QgKG9wZW5zb3VyY2UpCgovSW5mbyA2IDAgUgovUm9vdCA1IDAgUgovU2l6ZSAxMAo+PgpzdGFydHhyZWYKMTU2MwolJUVPRgo=",
  "qa-browser.jpg": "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KKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAr5c/Z6/5Ox+In/cT/8AS+OvqOvlz9nr/k7H4if9xP8A9L466aPwT9DCr8UfU+o6KKK5jcKKKKAPlz9vX/mS/wDt+/8AbevqOvlz9vX/AJkv/t+/9t6+o66an8GHz/Mwp/xZ/IKKKK5jcKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACvlz9nr/k7H4if9xP/ANL46+o6+XP2ev8Ak7H4if8AcT/9L466aPwT9DCr8UfU+o6KKK5jcKKKKAPlz9vX/mS/+37/ANt6+o6+XP29f+ZL/wC37/23r6jrpqfwYfP8zCn/ABZ/IKKKK5jcKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACvlz9nr/k7H4if9xP8A9L46+o6+XP2ev+TsfiJ/3E//AEvjrpo/BP0MKvxR9T6jooormNwooooA+XP29f8AmS/+37/23r6jr5c/b1/5kv8A7fv/AG3r6jrpqfwYfP8AMwp/xZ/IKKKK5jcKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACvlz9nr/AJOx+In/AHE//S+OvqOvlz9nr/k7H4if9xP/ANL466aPwT9DCr8UfU+o6KKK5jcKKKKAPlz9vX/mS/8At+/9t6+o6+XP29f+ZL/7fv8A23r6jrpqfwYfP8zCn/Fn8gooormNwooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAK+XP2ev+TsfiJ/3E//AEvjr6jr5c/Z6/5Ox+In/cT/APS+Oumj8E/Qwq/FH1Pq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",
  "qa-browser.webp": "UklGRhYFAABXRUJQVlA4IAoFAACwPACdASrgARgBPlEokUYjoqGhJhHoAHAKCWlu4XdhGS7qnPPO+gDoQNSH/4uTO+AP4B2b/y/8cuqu8Sno/4LwK90X/YMd1/tu4z/AD3A7xn8m/rH5kcwN1n/gPYV/k/+K/GT+S/R5+o/5/+yfkN7MvmT/I/038b/sG/k/85/zfqAet30Kv2EEO1RLO/PuC9wXuC9wXuCoZTdqa5NoExTaBMU2gTFNoExTaBMU2gTFNoExTaBMUhFLf/61sb7gvcF7gvcF7gvb+N+gKnqwvcF7gvcF7gvcFWwiiVF+fcF7gvcF7gvcF4xkiRbrfcF7gvcF7gvcF7TuN7myzvz7gvcF7gvcF7fxv0BFoUFM9NssTkOt0mWEKpY/sUEgmTS/il+daiWd+fGMkSGVxgTjwatkt8Kz6LRtRth8vxOd2sArNY67m6Z2+4L3Be4L2ncb3NmSbXcH1RLO/PuC9wVbCKJUX59wXuC9wXuC9wXjGSJFut9wXuC9wXuC9wXtO43ubLO/PuC9wXuC9wXt/G/QFT1YXuC9wXuC9wXuCrYRRKi/PuC9wXuC9wXuC8YyRIt1vuC9wXuC9wXuC9p3G8Zqqc6TYy2UOEsc8gTFNoExTaBMU2gTFNoExTaBMU2blYG+MMUvzrUSzvz7gvcF7gvAAAD+/+qR//Ox1OQtDxOR+HzDt/2vf/nA3sXGgjIm4HKZWmZgG/3RYO9KasGMltVYxpfiQEDH4RUBMZgRb+Ag/rDYgOcXBjcPP9X7RimAUiblRQBseAAAAD1WCDQuVrrunMRkPVfp1i9LePh3zEalHZKa+nhNjO3K807qT7xY6BfyewsfEgY2hiAXm2piocU6xZUR3LB+JHmLGVczpk1Uv5UVozfSk7WWAIATeV9/Ob0Lu8W0QEKmuAHk//6SwlgN80wi5Ul/iy4A67PBU7IAc6gEpQH8zAmMq0E0ARtbQBuzbPMn1Hl8CmJTCSa9OLbekVFCTi3ppGi/xDDM1FbXoPIglgUvZB9oMcEPUVn320QUZEsKRwu5O2oAQgRYDbDwCP1MBQdWlbvUtxaQ5SqE8zU7lVZuY2o5R65+ADOQ3LU7MmQKWhdCwNtqsHt1zrelL3YoLgXj+/a/Zk7/2lyv9gmkmLu0y727uqtMaXgE6Sk39aJHVn6yXnxztAXHq/r3tfwvaE/G61NP7geuN+BnlS7QDtXuSML/8zdPKayC4B2RQHW0dxcns8EQSoLy6c2ceprhCk4Cy39Gb1P+LyrIkJhqMuAQylah1RCOpdsW2GR6INWyVeYAPzZoitNXq32TjoKUBM8OGpQLhA8a3l9B2K/N2o41gR6J//yte/7Qx0275RMr8IT9QPObvyv6ty7suoiLxCM/yJkgthA2Bd5q6C0ES61WIBK1AbF59rlr2SLKDJyTv2+GKCJ0xy/vrtf/lIK9pAqMOXm5Pr7GMFTaGEJv9wbZDThsxLxSpL4q4ltgh68tr0or1HnNN06kFMEwahOvGy1sx/3FodYcMgHp4mmYFlLf+p62N33+vMuBco6Llv30lFOwVAKePbpTxcqdvx56KndF0cCA3GLHtCcHMSaVESd678SZdc+eNh5ZUK1SpgRJJLDopIcmePtv5VsTdOJi3AgAAAAAAAAD/I2/4PPiwkodg23/Dz82kpLCx/YiHKqZ6CaH8U03bvgRKx2nDGGaVwx5KUtiqWs126/JXXK6ftrd2QDMlYAAAAA=",
  "qa-browser.png": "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",
  "qa-browser.docx": "UEsDBBQAAAAIALNyeV3MVIwQ4AAAAJwBAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbH2Qy07DMBBFf8XyFsUTukAIJekCyhJYlA+w7Eli4Zc8bil/z6QtXaDC0r6PM7rd+hC82GMhl2Ivb1UrBUaTrItTL9+3z829XA/d9isjCbZG6uVca34AIDNj0KRSxsjKmErQlZ9lgqzNh54QVm17BybFirE2demQQ/eEo975KjYH/j5hC3qS4vFkXFi91Dl7Z3RlHfbR/qI0Z4Li5NFDs8t0wwYJVwmL8jfgnHvlHYqzKN50qS86sAs+U7Fgk9kFTqr/a67cmcbRGbzkl7ZckkEiHjh4dVGCdvHnfjjOPXwDUEsDBBQAAAAIALNyeV02V97cogAAABgBAAALAAAAX3JlbHMvLnJlbHONzzsOwjAMBuCrRN6pCwNCqGkXhNQVlQNEiZtGNA8l4XV7MjBQxMBo+/dnuekedmY3isl4x2Fd1cDISa+M0xzOw3G1g65tTjSLXBJpMiGxsuIShynnsEdMciIrUuUDuTIZfbQilzJqDEJehCbc1PUW46cBS5P1ikPs1RrY8Az0j+3H0Ug6eHm15PKPE1+JIouoKXO4+6hQvdtVYQHbBhcvti9QSwMEFAAAAAgAs3J5XRTtnzulAAAA4AAAABEAAAB3b3JkL2RvY3VtZW50LnhtbEWOwQ6CMAyGX2XZXYoejCGA8eJZoz7A3CqQsG5Zp8jbu2GMl6/p379/W+/fdhQvDDw4auS6KKVA0s4M1DXydj2udnLf1lNlnH5apCiSn7iaGtnH6CsA1j1axYXzSGn2cMGqmNrQweSC8cFpZE5xdoRNWW7BqoFkjrw7M+fqM0JGbC8zxR7joMX5IFhZP6L4nS5qyJbMsHBZZNTxFGARvonw/7b9AFBLAQIUABQAAAAIALNyeV3MVIwQ4AAAAJwBAAATAAAAAAAAAAAAAACAAQAAAABbQ29udGVudF9UeXBlc10ueG1sUEsBAhQAFAAAAAgAs3J5XTZX3tyiAAAAGAEAAAsAAAAAAAAAAAAAAIABEQEAAF9yZWxzLy5yZWxzUEsBAhQAFAAAAAgAs3J5XRTtnzulAAAA4AAAABEAAAAAAAAAAAAAAIAB3AEAAHdvcmQvZG9jdW1lbnQueG1sUEsFBgAAAAADAAMAuQAAALACAAAAAA=="
};

async function check(name, run) {
  try {
    await run();
    results.push({ check: name, status: 'Pass' });
  } catch (error) {
    results.push({ check: name, status: 'Fail', details: error.message });
  }
}

async function request(path, cookie, body, method = body ? 'POST' : 'GET') {
  return fetch(base + path, {
    method, headers: {
      Cookie: cookie,
      ...(body && !(body instanceof FormData) && { 'Content-Type': 'application/json' })
    },
    ...(body && { body: body instanceof FormData ? body : JSON.stringify(body) })
  });
}

try {
  await mkdir(fixtureDir, { recursive: true });
  for (const [name, encoded] of Object.entries(fixtureData)) {
    await writeFile(join(fixtureDir, name), Buffer.from(encoded, 'base64'));
  }
  const role = await prisma.role.findUnique({ where: { name: 'Intern' } });
  const designation = await prisma.designation.findUnique({ where: { name: 'Intern' } });
  const wing = await prisma.wing.findFirst({ where: { isActive: true } });
  const category = await prisma.category.findFirst({ where: { isActive: true } });
  const type = await prisma.publicationType.findFirst();
  const password = randomBytes(20).toString('hex');
  const owner = await prisma.user.create({ data: {
    username: 'qa_formats_' + randomBytes(6).toString('hex'), name: 'QA File Formats',
    passwordHash: await bcrypt.hash(password, 12), mustChangePassword: false,
    designationId: designation.id, wingId: wing.id, roles: { create: { roleId: role.id } }
  } });
  const cookie = 'token=' + (await login(owner.username, password)).token;
  const draftResponse = await request('/publications', cookie, {
    title: 'QA file-format publication', abstract: 'Synthetic sample for file format and preview checks.',
    year: 2026, wingId: wing.id, categoryId: category.id, typeId: type.id, authors: ['QA Author']
  });
  assert.equal(draftResponse.status, 201);
  const draft = await draftResponse.json();
  const uploaded = {};

  async function upload(name, bytes) {
    const body = new FormData();
    body.append('file', new Blob([bytes]), name);
    return request('/publications/' + draft.id + '/attachments', cookie, body);
  }

  for (const [name, mimeType] of [
    ['qa-browser.pdf', 'application/pdf'],
    ['qa-browser.jpg', 'image/jpeg'],
    ['qa-browser.webp', 'image/webp'],
    ['qa-browser.png', 'image/png'],
    ['qa-browser.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
  ]) {
    await check('Upload and retrieve ' + name, async () => {
      const bytes = await readFile(join(fixtureDir, name));
      const response = await upload(name, bytes);
      assert.equal(response.status, 201);
      const attachment = await response.json();
      uploaded[name] = attachment;
      assert.equal(attachment.mimeType, mimeType);
      const content = await request('/attachments/' + attachment.id + '/content', cookie);
      assert.equal(content.status, 200);
      assert.equal(content.headers.get('content-type').split(';')[0], mimeType);
      const returned = Buffer.from(await content.arrayBuffer());
      assert.deepEqual(returned, bytes);
      const metadata = await prisma.attachment.findUnique({ where: { id: attachment.id } });
      assert.equal(metadata.size, bytes.length);
      assert.equal(metadata.sha256, sha256(bytes));
    });
  }

  await check('DOCX content is served as a download', async () => {
    const response = await request('/attachments/' + uploaded['qa-browser.docx'].id + '/content', cookie);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-disposition'), /^attachment/);
  });
  await check('JPG and WebP are served inline', async () => {
    for (const name of ['qa-browser.jpg', 'qa-browser.webp']) {
      const response = await request('/attachments/' + uploaded[name].id + '/content', cookie);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-disposition'), /^inline/);
    }
  });

  // A non-owner reader checks the published preview path.
  const reader = await prisma.user.create({ data: {
    username: 'qa_format_reader_' + randomBytes(6).toString('hex'), name: 'QA Format Reader',
    passwordHash: await bcrypt.hash(password, 12), mustChangePassword: false,
    designationId: designation.id, wingId: wing.id, roles: { create: { roleId: role.id } }
  } });
  const readerCookie = 'token=' + (await login(reader.username, password)).token;
  await prisma.publication.update({ where: { id: draft.id }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
  const pdfId = uploaded['qa-browser.pdf'].id;
  const pageHashes = [];
  for (const page of [1, 2]) {
    await check('Two-page PDF preview page ' + page, async () => {
      const response = await request('/attachments/' + pdfId + '/preview?page=' + page, readerCookie);
      assert.equal(response.status, 200);
      const image = Buffer.from(await response.arrayBuffer());
      assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      pageHashes.push(sha256(image));
    });
  }
  await check('Preview pages contain different content', async () => {
    assert.equal(pageHashes.length, 2);
    assert.notEqual(pageHashes[0], pageHashes[1]);
  });
  await check('PDF page three returns end-of-document message', async () => {
    const response = await request('/attachments/' + pdfId + '/preview?page=3', readerCookie);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).message, 'This PDF has no such page.');
  });
  await check('Missing file returns clear error and recovers', async () => {
    const attachment = await prisma.attachment.findUnique({ where: { id: pdfId } });
    assert(/^[0-9a-f-]{36}$/i.test(attachment.storageKey));
    const path = join('./uploads/qa', attachment.storageKey);
    await rename(path, path + '.missing-test');
    try {
      const response = await request('/attachments/' + pdfId + '/content', readerCookie);
      assert.equal(response.status, 404);
      assert.equal((await response.json()).message, 'Document file not found');
    } finally {
      await rename(path + '.missing-test', path);
    }
    assert.equal((await request('/attachments/' + pdfId + '/content', readerCookie)).status, 200);
  });
  await check('Superseded file is unavailable', async () => {
    const id = uploaded['qa-browser.jpg'].id;
    await prisma.attachment.update({ where: { id }, data: { isSuperseded: true } });
    assert.equal((await request('/attachments/' + id + '/content', cookie)).status, 404);
    const details = await (await request('/publications/library/' + draft.id, readerCookie)).json();
    assert(!details.attachments.some(file => file.id === id));
  });

  await prisma.publication.update({ where: { id: draft.id }, data: { status: 'DRAFT' } });
  await check('Corrupt PDF preview fails safely', async () => {
    const response = await upload('corrupt.pdf', Buffer.from('%PDF-1.4\ninvalid content\n%%EOF'));
    assert.equal(response.status, 201);
    const attachment = await response.json();
    await prisma.publication.update({ where: { id: draft.id }, data: { status: 'PUBLISHED' } });
    const preview = await request('/attachments/' + attachment.id + '/preview', readerCookie);
    assert.equal(preview.status, 422);
    assert.equal((await preview.json()).message, 'Unable to render this PDF page.');
    assert.equal((await request('/health', readerCookie)).status, 200);
  });
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await prisma.$disconnect();
  await writeFile('../docs/testing/file-format-results.json', JSON.stringify({
    date: new Date().toISOString(),
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    scope: 'Isolated QA uploads, byte/hash round-trip and two-page PDF rendering.',
    pending: ['Legacy DOC sample', 'Opening DOCX in Microsoft Word', 'Browser upload and scrolling'],
    limitation: 'The corrupt PDF passes signature-based upload validation; preview rejects it safely.',
    results
  }, null, 2) + '\n');
}
console.log(JSON.stringify(results, null, 2));
process.exitCode = results.some(result => result.status === 'Fail') ? 1 : 0;
