# CDRD Knowledge Management System

An internal portal for submitting, assessing, releasing, and reading research publications at the Centre for Defence Research and Development (CDRD).

The frontend uses React and Vite in `client/`. The backend uses Node.js, Express, Prisma, and MySQL in `server/`.

## Local setup

Use Git, Node.js 24 with npm, and a running local MySQL server. For restricted PDF previews, install Poppler and make its `pdftoppm` executable available on PATH or set its full path in `server/.env`.

### 1. Clone and install

Run from PowerShell:

```powershell
git clone https://github.com/123sandali/CDRD-KMS.git
cd CDRD-KMS
npm --prefix server ci
npm --prefix client ci
```

### 2. Prepare MySQL

In MySQL Workbench or the MySQL console, sign in with a local database administrator account. Replace the example password with a local password of your own before running:

```sql
CREATE DATABASE cdrd_kms CHARACTER SET utf8mb4;
CREATE DATABASE cdrd_kms_shadow CHARACTER SET utf8mb4;

CREATE USER 'cdrd_dev'@'localhost' IDENTIFIED BY 'REPLACE_WITH_LOCAL_MYSQL_PASSWORD';

GRANT ALL PRIVILEGES ON cdrd_kms.* TO 'cdrd_dev'@'localhost';
GRANT ALL PRIVILEGES ON cdrd_kms_shadow.* TO 'cdrd_dev'@'localhost';
```

Use separate databases for the app and Prisma's shadow database. Prisma uses the shadow database when creating and checking migrations with `migrate dev`.

### 3. Set environment variables

From the repository root, copy the server template, then edit your new local file:

```powershell
Copy-Item server/.env.example server/.env
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

In `server/.env`:

- Enter your MySQL credentials in the `DB_*` fields and in all three connection URLs. Percent-encode reserved characters in URL passwords, but keep the raw password in `DB_PASSWORD`.
- Paste the generated value into `JWT_SECRET`. Set your own `SEED_ADMIN_PASSWORD` with at least 12 characters. If creating test accounts, also set `TEST_USER_PASSWORD` with at least 12 characters. Use passwords within bcrypt’s 72 UTF-8 byte limit.
- Set `PDF_PREVIEW_BIN` to your local executable path if `pdftoppm -v` cannot find it. For example, use a quoted path such as `"C:/tools/poppler/Library/bin/pdftoppm.exe"`.
- Leave `UPLOAD_DIR=./uploads` to store local uploads in `server/uploads`.

The frontend defaults to `http://localhost:5000/api`. If your API URL differs, copy `client/.env.example` to `client/.env` and change `VITE_API_URL`. Use the same hostname for both apps, and set `CLIENT_URL` to the exact frontend origin. Restart the affected dev server after editing its environment file.

### 4. Apply migrations and seed local accounts

Run from the repository root:

```powershell
cd server
npx prisma migrate deploy
npx prisma generate
npm run seed

# Optional. Set TEST_USER_PASSWORD first.
node prisma/seed-test-users.js
cd ..
```

`migrate deploy` applies the checked-in migrations. Use `migrate dev` when adding a new schema migration during development. If Prisma generation reports a locked Windows engine DLL, stop the backend, generate the client, and restart it.

The initial seed creates reference data, roles, and the configured Super Admin account. Use the credentials you set in `server/.env` and change the password at first sign-in. The optional test seed creates role accounts for local testing. Rerunning it leaves existing passwords as they are.

### 5. Run and verify

From the repository root, open two terminals:

```powershell
# Terminal 1
npm --prefix server run dev
```

```powershell
# Terminal 2
npm --prefix client run dev
```

Check [API health](http://localhost:5000/api/health) and open the [portal](http://localhost:5173). Sign in, save a draft, and upload one PDF or Word main paper. Replace main paper changes that document without affecting supporting files. Add supporting PDF, Word, TXT, ODT, XLSX, CSV or PPTX documents with a title; original filenames are retained. Optional images, YouTube videos, GitHub source code and titled HTTPS links are also supported. Files are limited to 25 MB each. TXT/CSV must use UTF-8. Only PDFs and images have browser previews. Other files download when access permits.

Before opening a pull request, run:

```powershell
npm --prefix client run lint
npm --prefix client run build
```

Commit source files, applicable lockfile changes, and new Prisma migrations. Keep your real `.env` files, uploaded files, and database backups local. Share the placeholder templates with contributors.

## Backup and restore

Keep a MySQL dump and a copy of `UPLOAD_DIR` together. The database holds attachment metadata and storage keys, while the files live in the upload folder. See [Backup and restore](docs/backup-restore.md) for the commands and checks.
