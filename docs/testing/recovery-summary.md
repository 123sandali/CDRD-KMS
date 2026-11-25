# Backup and recovery check

Date: 25 November 2026.
Source database: cdrd_kms_qa.
Restore target: cdrd_kms_qa_restore.

| Check | Result |
|---|---|
| Real MySQL dump | Pass |
| Upload ZIP extraction and file hashes | Pass — 13 files match |
| Stored attachment sizes and available database hashes | Pass — 12 stored attachments |
| Source records and files unchanged during backup | Pass |
| Restore database access | Blocked — missing table privileges |
| Database import and full row comparison | Not run |
| Restored migration history | Not run |
| Restored login, files, preview and restart | Not run |

Four metadata-only documents belong to earlier workflow fixtures.
They have no stored file. Eight YouTube links are held in the database.

The dump, ZIP and detailed hash manifest are in the ignored backups folder.
See recovery-results.json for the exact backup path.

## Unblock

Run in MySQL Workbench with a database administrator account:

```sql
GRANT ALL PRIVILEGES ON cdrd_kms_qa_restore.*
TO 'cdrd_migrate'@'localhost';
```

Then run from server:

```powershell
node qa/recovery-checks.mjs
```

The runner takes a fresh QA backup and refuses to overwrite a nonempty restore database.
Pause other QA tests while it runs.
It creates a synthetic reader and publication, then keeps the random test password only in memory.
Database and file verification use the configured migration account.
Runtime verification with a least-privilege restore account remains pending.

Full recovery is not yet verified.
