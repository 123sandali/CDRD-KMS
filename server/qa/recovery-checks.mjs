import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const serverDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDatabase = 'cdrd_kms_qa';
const restoreDatabase = 'cdrd_kms_qa_restore';
const sourceUploads = join(serverDir, 'uploads', 'qa');
const sourceUrl = new URL(process.env.MIGRATION_DATABASE_URL);
sourceUrl.pathname = '/' + sourceDatabase;
const restoreUrl = new URL(sourceUrl);
restoreUrl.pathname = '/' + restoreDatabase;
const reportPath = join(serverDir, '..', 'docs', 'testing', 'recovery-results.json');
const results = [];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

async function verify(name, run) {
  try {
    const details = await run();
    results.push({ check: name, status: 'Pass', ...(details && { details }) });
  } catch (error) {
    results.push({ check: name, status: 'Fail', details: error.message });
    throw error;
  }
}

async function fileManifest(directory, root = directory) {
  const files = {};
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) Object.assign(files, await fileManifest(path, root));
    else if (entry.isFile()) {
      const bytes = await readFile(path);
      files[relative(root, path).replaceAll('\\', '/')] = { size: bytes.length, sha256: hash(bytes) };
    } else {
      throw new Error('Unexpected non-file entry in QA uploads.');
    }
  }
  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
}

async function databaseManifest(client) {
  const tables = await client.$queryRawUnsafe('SHOW TABLES');
  const manifest = {};
  for (const table of tables.map(row => Object.values(row)[0]).sort()) {
    assert(/^[A-Za-z0-9_]+$/.test(table), 'Unexpected table name.');
    const rows = await client.$queryRawUnsafe('SELECT * FROM `' + table + '`');
    const definition = await client.$queryRawUnsafe('SHOW CREATE TABLE `' + table + '`');
    // Prisma can return SHOW columns as f0/f1 instead of their MySQL display names.
    const createTable = Object.values(definition[0]).find(value =>
      typeof value === 'string' && value.startsWith('CREATE TABLE ')
    );
    assert(createTable, 'Table definition was not returned.');
    const serialised = rows.map(row => JSON.stringify(row, (_, value) =>
      typeof value === 'bigint' ? value.toString() : value
    )).sort();
    // MySQL may spell out a column charset that already matches the table default.
    const tableCharset = createTable.match(/DEFAULT CHARSET=([A-Za-z0-9_]+)/)?.[1];
    const normalisedDefinition = tableCharset
      ? createTable.replaceAll(' CHARACTER SET ' + tableCharset + ' ', ' ')
      : createTable;
    manifest[table] = {
      rows: rows.length,
      sha256: hash(serialised.join('\n')),
      schemaSha256: hash(normalisedDefinition)
    };
  }
  return manifest;
}

// A child starts the real API with restored data and files, without changing normal .env files.
if (process.argv.includes('--verify-api')) {
  assert.equal(new URL(process.env.DATABASE_URL).pathname, '/' + restoreDatabase);
  assert(resolve(process.env.UPLOAD_DIR).startsWith(resolve(serverDir, '..', 'backups') + sep));
  const { default: app } = await import('../src/app.js');
  const { prisma } = await import('../src/config/database.js');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  try {
    const login = await fetch(base + '/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: process.env.QA_RECOVERY_USER, password: process.env.QA_RECOVERY_PASSWORD })
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const headers = { Cookie: cookie };
    assert.equal((await fetch(base + '/auth/me', { headers })).status, 200);
    const paperId = Number(process.env.QA_RECOVERY_PAPER);
    const details = await fetch(base + '/publications/library/' + paperId, { headers });
    assert.equal(details.status, 200);
    const paper = await details.json();
    assert(paper.attachments.some(file => file.youtubeVideoId === 'dQw4w9WgXcQ'));
    const fileId = Number(process.env.QA_RECOVERY_FILE);
    const content = base + '/attachments/' + fileId + '/content';
    const file = await fetch(content, { headers });
    assert.equal(file.status, 200);
    assert.equal(hash(Buffer.from(await file.arrayBuffer())), process.env.QA_RECOVERY_SHA);
    const preview = await fetch(base + '/attachments/' + fileId + '/preview', { headers });
    assert.equal(preview.status, 200);
    assert.equal(Buffer.from(await preview.arrayBuffer()).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const attachment = await prisma.attachment.findUnique({ where: { id: fileId } });
    const path = join(process.env.UPLOAD_DIR, attachment.storageKey);
    const missingPath = path + '.missing-test';
    await rename(path, missingPath);
    try {
      const missing = await fetch(content, { headers });
      assert.equal(missing.status, 404);
      assert.equal((await missing.json()).message, 'Document file not found');
    } finally {
      await rename(missingPath, path);
    }
    assert.equal((await fetch(content, { headers })).status, 200);
    console.log('Restored login, library, YouTube, file bytes, preview and missing-file recovery passed.');
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await prisma.$disconnect();
  }
} else {
  const source = new PrismaClient({ datasources: { db: { url: sourceUrl.href } } });
  const restore = new PrismaClient({ datasources: { db: { url: restoreUrl.href } } });
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-') + '-' + randomBytes(3).toString('hex');
  const backup = resolve(serverDir, '..', 'backups', 'qa-recovery-' + stamp);
  const extracted = join(backup, 'restore-check');
  const restoredUploads = join(extracted, 'qa');
  const dumpPath = join(backup, 'database.sql');
  const zipPath = join(backup, 'uploads.zip');
  const mysqlBin = process.env.QA_MYSQL_BIN || 'C:/Program Files/MySQL/MySQL Server 8.0/bin';
  const connection = [
    '--host=' + sourceUrl.hostname, '--port=' + (sourceUrl.port || '3306'),
    '--user=' + decodeURIComponent(sourceUrl.username)
  ];
  const childEnv = { ...process.env, MYSQL_PWD: decodeURIComponent(sourceUrl.password) };
  const report = {
    date: new Date().toISOString(), sourceDatabase, restoreDatabase,
    backupFolder: relative(resolve(serverDir, '..'), backup).replaceAll('\\', '/'),
    scope: 'QA-only MySQL dump, upload archive and isolated restore. No production data.',
    results
  };
  try {
    assert.equal(sourceUrl.pathname, '/cdrd_kms_qa');
    assert.equal(restoreUrl.pathname, '/cdrd_kms_qa_restore');
    assert.notEqual(sourceDatabase, restoreDatabase);
    assert(backup.startsWith(resolve(serverDir, '..', 'backups') + sep));
    await mkdir(backup, { recursive: true });

    // The fixture password remains only in this process and the verification child's environment.
    const marker = 'qa_recovery_' + randomBytes(6).toString('hex');
    const password = randomBytes(20).toString('hex');
    const role = await source.role.findUnique({ where: { name: 'Intern' } });
    const designation = await source.designation.findUnique({ where: { name: 'Intern' } });
    const wing = await source.wing.findFirst({ where: { isActive: true } });
    const category = await source.category.findFirst({ where: { isActive: true } });
    const type = await source.publicationType.findFirst();
    const user = await source.user.create({ data: {
      username: marker, name: 'QA Recovery Reader', designationId: designation.id, wingId: wing.id,
      mustChangePassword: false, passwordHash: await bcrypt.hash(password, 12),
      roles: { create: { roleId: role.id } }
    } });
    const pdfSource = await readFile(join(serverDir, 'qa', 'library-checks.mjs'), 'utf8');
    const pdf = Buffer.from(pdfSource.match(/const pdf=Buffer.from\('([^']+)','base64'\)/)[1], 'base64');
    const storageKey = randomUUID();
    await mkdir(sourceUploads, { recursive: true });
    await writeFile(join(sourceUploads, storageKey), pdf, { flag: 'wx' });
    const otherOwner = await source.user.findFirst({ where: { id: { not: user.id } } });
    const paper = await source.publication.create({ data: {
      title: marker, abstract: 'Synthetic publication for backup recovery checks.', year: 2026,
      ownerId: otherOwner.id, wingId: wing.id, categoryId: category.id, typeId: type.id,
      status: 'PUBLISHED', publishedAt: new Date(), authors: { create: { name: 'QA Recovery Author' } },
      attachments: { create: [
        { fileName: 'QA recovery.pdf', storageKey, size: pdf.length, mimeType: 'application/pdf', sha256: hash(pdf) },
        { fileName: 'QA video', mimeType: 'application/vnd.cdrd.youtube', size: 0, youtubeVideoId: 'dQw4w9WgXcQ' }
      ] }
    }, include: { attachments: true } });
    const file = paper.attachments.find(attachment => attachment.storageKey);
    const databaseBefore = await databaseManifest(source);
    const filesBefore = await fileManifest(sourceUploads);
    await writeFile(join(backup, 'manifest.json'), JSON.stringify({ database: databaseBefore, files: filesBefore }, null, 2));

    await verify('MySQL dump created', async () => {
      const dump = spawnSync(join(mysqlBin, 'mysqldump.exe'), [
        ...connection, '--single-transaction', '--no-tablespaces', '--set-gtid-purged=OFF',
        '--result-file=' + dumpPath, sourceDatabase
      ], { env: childEnv, encoding: 'utf8', windowsHide: true, timeout: 120000 });
      assert.equal(dump.status, 0, 'MySQL dump failed. Check the local account privileges.');
      assert((await stat(dumpPath)).size > 0);
      return { bytes: (await stat(dumpPath)).size };
    });
    await verify('Upload archive extracted with matching hashes', async () => {
      const archive = spawnSync('powershell.exe', ['-NoProfile', '-Command',
        "$ErrorActionPreference='Stop'; Compress-Archive -LiteralPath $env:QA_UPLOADS -DestinationPath $env:QA_ZIP; Expand-Archive -LiteralPath $env:QA_ZIP -DestinationPath $env:QA_EXTRACT"
      ], { env: { ...process.env, QA_UPLOADS: sourceUploads, QA_ZIP: zipPath, QA_EXTRACT: extracted },
        encoding: 'utf8', windowsHide: true, timeout: 120000 });
      assert.equal(archive.status, 0, 'Upload archive or extraction failed.');
      assert.deepEqual(await fileManifest(restoredUploads), filesBefore);
      return { files: Object.keys(filesBefore).length };
    });
    await verify('Stored attachment metadata matches original files', async () => {
      const attachments = await source.attachment.findMany();
      let checked = 0, metadataOnlyDocuments = 0, youtubeLinks = 0;
      for (const attachment of attachments) {
        if (attachment.youtubeVideoId) { youtubeLinks++; continue; }
        if (!attachment.storageKey) { metadataOnlyDocuments++; continue; }
        const entry = filesBefore[attachment.storageKey];
        assert(entry, 'Stored attachment file is missing from source QA uploads.');
        assert.equal(entry.size, attachment.size);
        if (attachment.sha256) assert.equal(entry.sha256, attachment.sha256);
        checked++;
      }
      return { checked, metadataOnlyDocuments, youtubeLinks };
    });
    await verify('QA data and files stayed unchanged during backup', async () => {
      assert.deepEqual(await databaseManifest(source), databaseBefore);
      assert.deepEqual(await fileManifest(sourceUploads), filesBefore);
    });

    // Refuse to overwrite an earlier restore run or any unrelated tables.
    let restoreTables;
    try {
      restoreTables = await restore.$queryRawUnsafe('SHOW TABLES');
      for (const name of restoreTables.map(row => Object.values(row)[0])) {
        assert(/^[A-Za-z0-9_]+$/.test(name), 'Unexpected restore table name.');
        const rows = await restore.$queryRawUnsafe('SELECT COUNT(*) AS total FROM `' + name + '`');
        assert.equal(Number(rows[0].total), 0, 'Restore database is not empty.');
        assert.equal(name.toLowerCase(), 'qa_restore_access_check', 'Restore database contains unexpected tables.');
      }
    } catch (error) {
      if (error.meta?.code === '1142' || error.meta?.code === '1044') {
        results.push({ check: 'Restore database access', status: 'Blocked',
          details: 'The migration account needs privileges on cdrd_kms_qa_restore.* before import and verification.' });
        report.status = 'Blocked';
        process.exitCode = 2;
      } else throw error;
    }

    if (report.status !== 'Blocked') {
      if (restoreTables.length) await restore.$executeRawUnsafe('DROP TABLE QA_Restore_Access_Check');
      await verify('Database imported into separate restore schema', async () => {
        const imported = spawnSync(join(mysqlBin, 'mysql.exe'), [
          ...connection, '--database=' + restoreDatabase, '--execute=source ' + dumpPath.replaceAll('\\', '/')
        ], { env: childEnv, encoding: 'utf8', windowsHide: true, timeout: 120000 });
        assert.equal(imported.status, 0, 'MySQL import failed. Check the local restore privileges.');
      });
      await verify('Every restored table matches row counts and hashes', async () => {
        assert.deepEqual(await databaseManifest(restore), databaseBefore);
        return { tables: Object.keys(databaseBefore).length };
      });
      await verify('Effective restored column definitions match', async () => {
        const columns = client => client.$queryRaw`
          SELECT TABLE_NAME, COLUMN_NAME, ORDINAL_POSITION, COLUMN_TYPE,
                 IS_NULLABLE, COLUMN_DEFAULT, EXTRA, CHARACTER_SET_NAME, COLLATION_NAME
          FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE()
          ORDER BY TABLE_NAME, ORDINAL_POSITION
        `;
        const [original, recovered] = await Promise.all([columns(source), columns(restore)]);
        assert.deepEqual(recovered, original);
        return { columns: original.length };
      });
      await verify('Restored migration history is complete', async () => {
        const migrations = await restore.$queryRawUnsafe('SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations');
        const local = (await readdir(join(serverDir, 'prisma', 'migrations'), { withFileTypes: true }))
          .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
        assert.deepEqual(migrations.filter(row => row.finished_at && !row.rolled_back_at).map(row => row.migration_name).sort(), local);
      });
      for (const attempt of [1, 2]) {
        await verify('Restored API login and file recovery, start ' + attempt, async () => {
          const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--verify-api'], {
            cwd: serverDir, env: {
              ...process.env, DATABASE_URL: restoreUrl.href, MIGRATION_DATABASE_URL: restoreUrl.href,
              DB_NAME: restoreDatabase, NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5174',
              UPLOAD_DIR: restoredUploads, QA_RECOVERY_USER: marker, QA_RECOVERY_PASSWORD: password,
              QA_RECOVERY_PAPER: String(paper.id), QA_RECOVERY_FILE: String(file.id), QA_RECOVERY_SHA: hash(pdf)
            }, encoding: 'utf8', windowsHide: true, timeout: 60000
          });
          assert.equal(child.status, 0, 'Restored API checks failed. Review the isolated restore instance.');
        });
      }
      await verify('Source QA data unaffected by restore exercise', async () => {
        assert.deepEqual(await databaseManifest(source), databaseBefore);
        assert.deepEqual(await fileManifest(sourceUploads), filesBefore);
      });
      report.status = 'Pass';
    }
  } catch (error) {
    report.status = 'Fail';
    report.error = error.message;
    process.exitCode = 1;
  } finally {
    await source.$disconnect();
    await restore.$disconnect();
    await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
  }
  console.log(JSON.stringify(report, null, 2));
}
