# Backup and recovery check

Date: 25 November 2026.
Source database: cdrd_kms_qa.
Restore target: cdrd_kms_qa_restore.

| Check | Result |
|---|---|
| Real MySQL dump | Pass |
| Upload ZIP extraction and file hashes | Pass — 17 files match |
| Stored attachment sizes and available database hashes | Pass — 16 stored attachments |
| Source records and files unchanged during backup | Pass |
| Database import and full row/schema comparison | Pass — 18 tables match |
| Effective column types, defaults and collations | Pass — 91 columns match |
| Restored migration history | Pass — all 5 migrations |
| Restored login, files, preview and restart | Pass — two API starts |
| Missing restored file and recovery | Pass — useful 404, then access restored |
| Original QA data unaffected by restore | Pass |

Four metadata-only documents belong to earlier workflow fixtures.
They have no stored file. Twelve YouTube links are held in the database.

The dump, ZIP and detailed hash manifest are in the ignored backups folder.
See recovery-results.json for the exact backup path.

## Run again

The required grant is now applied to the QA restore database:

```sql
GRANT ALL PRIVILEGES ON cdrd_kms_qa_restore.*
TO 'cdrd_migrate'@'localhost';
```

Run from server with an empty QA restore database:

```powershell
node qa/recovery-checks.mjs
```

The runner takes a fresh QA backup and refuses to overwrite a nonempty restore database.
The successful restored database is retained for inspection.
Pause other QA tests while it runs.
It creates a synthetic reader and publication, then keeps the random test password only in memory.
Database and file verification use the configured migration account.
Runtime verification with a least-privilege restore account remains pending.

11 recovery checks passed in the isolated QA environment.
Production hosting, browser recovery checks and recovery-time targets remain pending.

The runner's schema parser was corrected for Prisma SHOW results (f0/f1 columns).
The first import preserved every row but failed a literal schema-text comparison.
MySQL added redundant column charset clauses during restore.
The runner now normalises those clauses and separately verifies effective column metadata.
The full rerun passed. No application code change was needed.
