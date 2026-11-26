# QA baseline

Prepared on 25 November 2026.

## Current status

Portal settings: 18 checks passed. Last-admin safeguard tests remain Blocked by
disposable-schema table permissions. See admin-guard-summary.md. The original QA
setting was restored after testing.

Assessment edge run: 33 checks passed across nine roles and concurrent publication
writes. Fixed an edit/submission race that could lose abstract changes while saving
authors. See assessment-edge-summary.md and assessment-edge-results.json.

Role/account edge run: 37 checks passed, including eight staff roles, eight
designation mappings and concurrent account updates. See role-edge-summary.md.
Browser workflow is excluded from the current testing scope at the owner's request.

Backend smoke checks passed: 53 JavaScript syntax checks, Prisma schema validation,
QA API health and frontend HTTP availability. See backend-smoke-summary.md.

Dependency/build review: lint and build pass. Package advisories need follow-up;
see dependency-build-summary.md. Browser approval confirmation was skipped at the
owner's request; its remaining workflow checks are still pending.

- 66 test cases prepared across 9 workbook tabs.
- Workbook status: 1 Pass and 65 Not run. API and partial browser results are recorded below.
- Baseline commit: 502c6f133bec3a779d52be823ed7ac63bade49d2.
- Record the actual tested commit and any local changes before each run.
- QA database cdrd_kms_qa is migrated. Isolated role accounts are prepared.

## Authentication API run

16 backend checks passed against real HTTP endpoints and the QA MySQL database.
See auth-results.json for individual results.

- Login succeeds for all nine roles.
- Invalid credentials and disabled accounts are rejected.
- Disabled sessions remain invalid after re-enabling.
- Temporary passwords require a change.
- Password resets invalidate old sessions.
- Logout clears the cookie and expired tokens are rejected.
- The sixth login attempt is rate-limited.
- Invalid password changes are rejected.

14 Chrome desktop browser checks passed for Intern and Super Admin. See browser-auth-results.md.
Other roles, mobile layouts, keyboard focus and browser password submission still need testing.
Workbook cases remain Not run until their full steps are complete. RECO-002 is now Pass.
The API runner uses the migration connection for isolated QA access. Least-privilege app-account testing is pending.

Run again from server with node qa/auth-checks.mjs.
The runner refreshes only its named QA accounts and uses random temporary passwords.

## Sources

- SRS.docx, dated 3 November 2026, provided by the project owner.
- Current client routes, API services, assessment policy and account seed.
- Agreed additions: image/YouTube attachments, restricted PDF reader, Show/Hide, designation roles and readable activity history.
- FR references follow the SRS. Change, Usability, Security, Performance and Operations identify later additions or QA coverage.

## Prepare the environment

1. Use a separate QA checkout, database, shadow database and upload folder.
2. Follow the root README to install dependencies and configure that checkout.
3. Point every database URL at the QA databases before running migrations or seed commands.
4. Use separate ports, such as client 5174 and API 5001. Set CLIENT_URL and VITE_API_URL to match.
5. Configure Poppler and confirm PDF preview works.
6. Run migrations, generate Prisma Client, and run the initial seed.
7. Set a local TEST_USER_PASSWORD and run node prisma/seed-test-users.js.
8. Record browser, OS, Node version, commit and test date in the test record.

Keep credentials in the local environment file. Do not put them in the workbook.

## Accounts and data

## Author API run

28 HTTP checks passed against the isolated QA database.
See author-results.json. Run from server with node qa/author-checks.mjs.

Covered draft creation/editing, required fields, invalid references, ownership,
PNG round-trip, DOCX package acceptance, YouTube formats, rejected uploads,
document requirement, duplicate submission and pending-review edit protection.

The initial run had two incorrect expected status codes. Corrected them to
409 for an unknown wing reference and 413 for an oversized upload. The rerun passed.
No application code change was needed.

Pending: author browser flow, PDF/DOC/JPG/WebP acceptance, document rendering,
inactive reference handling, upload/submission race and revision/resubmission.
DOCX acceptance used a generated package; opening it in Word was not tested.
The QA fixtures remain available for later assessment checks.

The test seed creates dg_test, dd_test, cc_test, so_test, head_test, officer_test, research_test and intern_test in IT & GIS.
The initial Super Admin uses SEED_ADMIN_USERNAME.

Also prepare through the admin UI:

- A second author and assessor in Aeronautical.
- A second Super Admin using an isolated fixture if needed. The normal account form preserves existing grants but cannot create a Super Admin.
- An inactive account, a first-login account and a user without an assigned wing.
- Publications in all six statuses, across both wings.
- Shown and hidden papers, all-staff and wing-only papers, downloads on and off.
- At least 21 records for paging tests.
- Small PDF, multi-page PDF, DOC, DOCX, JPG, PNG and WebP files.
- Invalid, oversized, renamed and corrupt files made only from sample data.
- Valid and invalid YouTube links.

## Expected role baseline

| Role | Read and submit | Assess | Scope | Administration |
|---|---|---|---|---|
| Super Admin | Yes | Yes | All wings | Yes |
| DG, DD, Chief Controller, SO I | Yes | Yes | All wings | No |
| Wing Head, Wing Officer | Yes | Yes | Own wing | No |
| Research Officer, Intern | Yes | No | No assessment | No |

Compare the configured permissions with this baseline before testing. Editable role permissions can change access.
Self-assessment is denied for every role.
Release requires publication:publish. Confirm the intended release roles with CDRD.
The SRS leaves cross-wing authority open. The table records the current implementation for acceptance review.

## Run and record

## Administration API run

28 checks passed. See admin-results.json.
Run from server with node qa/admin-checks.mjs.

Covered anonymous/staff admin restrictions, mapped designations, account creation,
duplicate usernames, role injection, designation edits, preserved Super Admin access,
self-disable prevention, account status/session behaviour, wings/categories,
locked permissions, live permission changes and activity filters with account names.

The suite restored editable Intern permissions after execution.
Pending: all designation variations, last-active-admin race, admin write attempts by
every staff role, duplicate organisation names, portal-setting changes through HTTP,
publication title resolution in audit results and admin browser usability.

Start with Authentication, then Author, Assessment, Library and Administration.
Follow with UI, Security, Performance and Recovery.
For cases covering multiple roles or browsers, record each variation in Actual result or linked evidence.

Use Pass, Fail, Blocked or Not run. Fill Actual result, tested commit, date and tester.
Save small, sanitised screenshots in evidence using the test ID.
For a failure, record steps, expected/actual behaviour, severity and issue reference.

## Open decisions

## Assessment and release API run

19 checks passed. See assessment-results.json.
Run from server with node qa/assessment-checks.mjs.

Covered role and wing restrictions, self-assessment prevention, simultaneous claims,
required comments, change requests, revision/resubmission, manual and automatic release,
duplicate release protection, rejection records and final-decision protection.

These tests used document metadata fixtures. They do not verify file contents or rendering.
Assessment/release browser workflows and performance are pending.
The suite restored the QA release setting after execution.

## Author browser progress

Draft creation and video-link saving passed. Submission stayed disabled without a document.
Empty dropdowns displayed technical errors. Updated the messages to plain language.
Browser retest of those messages is pending.
File uploads were blocked by Chrome extension file access; native browser control then stopped.
Image/PDF browser uploads, submission and rendering remain pending.

- CDRD approval of cross-wing assessment scope and release roles.
- Expected concurrent users, dataset size and maximum practical document size.
- Agreed p95 response targets, error rate and supported browsers.
- Representatives for each role to perform acceptance testing.

## Completion rules

## Library and access API run

25 checks passed. See library-results.json.
Run from server with node qa/library-checks.mjs.

Covered published-only results, title/abstract search, all six filters,
combined filters, empty results, pagination, detail metadata and invalid queries.
Verified real PDF bytes, inline/download headers, download blocking, PNG preview rendering
and end-of-document response.

Wing-only and hidden papers were denied through direct detail, file and preview URLs.
Hidden papers remained manageable by admin and returned after Show was saved.
Cached previews still checked access.

Pending: browser search/filter interaction, multi-page scrolling, damaged/missing files,
revoking role read/download permissions and larger datasets.
The PDF fixture is synthetic. No real research document was used.

- All agreed requirements and role variations tested.
- No unresolved critical or high-severity defects.
- Core workflow passes after the final fixes.
- Performance meets the agreed workload and targets.
- Backup restore verified in isolation.
- CDRD role representatives approve their tasks.

## Execution totals

## Frontend usability progress

18 Chrome layout observations passed across six core pages at widths 320, 768 and 1440.
Eight focused interaction checks passed.
Fixed and retested publication error associations, blank activity user searches,
and reset-password form focus.
The earlier plain-language dropdown validation fix was also retested.
See ui-summary.md and ui-layout-results.json.

Full accessibility, remaining screens, other browsers, mobile devices and browser
file uploads are still pending. Broader workbook UI cases remain Not run.

## Backup and recovery progress

11 recovery checks passed. A real QA database dump was imported into a separate schema.
18 tables match in row content and normalised schema. All 91 column definitions match.
17 archived files match. 16 attachments have stored files.
All five migrations are present.

Restored login, library, YouTube link, PDF bytes and preview worked after two API starts.
A temporarily missing restored file returned a clear 404 and worked after recovery.
Original QA records and files remained unchanged during the restore.
See recovery-summary.md and recovery-results.json.
Production and least-privilege restore checks remain pending.

## Performance baseline

Completed 546 measured HTTP requests using 1,000 added synthetic QA publications.
542 returned 200. Four cold PDF requests returned the configured 503 busy response.
Later sequential PDF requests all succeeded.

Read p95 at ten concurrent request workers was 59 ms.
See performance-summary.md and performance-results.json for limits and details.
No production acceptance target has been agreed.
Sustained memory stability, frontend performance and write workloads remain pending.

## Security and integrity API run

18 targeted checks passed. See security-results.json.
Run from server with node qa/security-checks.mjs.

Covered forged/malformed tokens, credential-field exposure, invalid JSON, body limits,
owner/status injection, invalid IDs, SQL-like searches, plain-text markup in JSON,
failed-insert rollback, anonymous writes, CORS origin restrictions, file traversal
and basic response headers.

The first file-path check used a promise assertion for a synchronous error.
Corrected the test; the rerun passed. No application change was required.

Pending: rendered XSS checks in every UI, cross-site browser write attempts,
dependency review, logout-token replay policy, production cookie/HTTPS configuration,
upload parser fuzzing and transaction failure injection.
These results cover the listed checks only.

| Total | Pass | Fail | Blocked | Not run |
|---|---|---|---|---|
| 66 | 1 | 0 | 0 | 65 |
