# Backup and restore

Back up the MySQL database and the upload folder as one set. Keep the set in a private location. It contains account records and uploaded publications.

## Back up

1. Pause uploads and other writes while taking the database dump and copying the upload folder.
2. Use a MySQL account that can dump the application database. The example runs in PowerShell from the repository root. Adjust the MySQL binary path, database name, and upload directory to match your environment. MySQL prompts for the password.

```powershell
$mysqlBin = 'C:/Program Files/MySQL/MySQL Server 8.0/bin'
$backup = Join-Path $PWD ("backups/cdrd-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$uploads = Join-Path $PWD 'server/uploads'
New-Item -ItemType Directory -Path $backup

& "$mysqlBin/mysqldump.exe" --host=127.0.0.1 --user=cdrd_migrate --password --single-transaction --no-tablespaces --set-gtid-purged=OFF "--result-file=$backup/database.sql" cdrd_kms
if ($LASTEXITCODE -ne 0) { throw 'Database dump failed.' }

Compress-Archive -LiteralPath $uploads -DestinationPath "$backup/uploads.zip" -ErrorAction Stop
```

The example assumes the upload directory contains files. If the installation has never received uploads, record that the directory was empty and create an empty one during restore.

## Restore and verify

1. Create a separate, empty restore database, such as `cdrd_kms_restore`, and grant a restore user access to it. Confirm the target name before importing.
2. From the repository root, set `$backup` to the folder containing your matching dump and ZIP. Import into the restore database and extract uploads to a new folder.

```powershell
$dump = (Join-Path $backup 'database.sql').Replace('\', '/')
$restoreFolder = Join-Path $PWD 'backups/restore-check'
& "$mysqlBin/mysql.exe" --host=127.0.0.1 --user=cdrd_restore --password --database=cdrd_kms_restore "--execute=source $dump"
if ($LASTEXITCODE -ne 0) { throw 'Database import failed.' }

Expand-Archive -LiteralPath "$backup/uploads.zip" -DestinationPath $restoreFolder -ErrorAction Stop
```

3. Start a separate test instance with `DATABASE_URL` and `MIGRATION_DATABASE_URL` pointing to the restore database and `UPLOAD_DIR` pointing to the extracted upload folder. Use a different port and keep the working environment file intact.
4. Check the restored Prisma migration history, then sign in and open a publication with an uploaded document. Compare the file’s SHA-256 hash with the corresponding attachment record. YouTube links are restored from the database.
