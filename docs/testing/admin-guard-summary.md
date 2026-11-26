# Portal settings and admin safeguard checks

26 November 2026.

18 portal-setting checks passed:
- All eight staff roles and anonymous users were denied setting changes.
- Six invalid payloads were rejected without changing data or audit history.
- Both release-authorization values saved, reloaded and recorded the correct actor.
- Concurrent setting writes matched the final audit value.

No application fix was needed. The original QA setting was restored and generated
accounts were disabled with their sessions revoked.

Last-admin testing is Blocked. The migration account could create a disposable
schema but could not read its migration table. The empty temporary schemas were
removed. Existing accounts were not disabled to simulate the last-admin scenario.

To test this later, use a local test database administrator connection with CREATE,
DROP and migration/table privileges on the disposable schemas. Do not broaden the
production application account. The runner creates a random cdrd_kms_qa_guard_*
schema, applies migrations and seed, then removes only that schema afterward.

Run from server: node qa/admin-guard-checks.mjs.
If isolation setup fails, it falls back to settings checks in cdrd_kms_qa and records
the admin safeguard tests as Blocked. Exit code 2 means incomplete due to blocking;
1 means a test failed; 0 means all executed checks passed without blockers.
Do not run alongside other suites that change the release setting.

See admin-guard-results.json. Browser workflow is excluded at the owner's request.
