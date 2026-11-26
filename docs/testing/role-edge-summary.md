# Role and account edge checks

26 November 2026 — isolated QA database, HTTP endpoints and stored records.

37 checks passed:
- All eight staff roles were denied account creation, admin deactivation and wing creation.
- All eight designations mapped correctly on account creation and edit.
- Unassigned wings were accepted; inactive wing assignment was rejected without changing the account.
- Duplicate wing and category names were rejected without duplicate records.
- Concurrent edits retained a matching name, designation and role.
- Successful edits had matching audit events.
- Repeated concurrent disable requests produced one event and invalidated the session.

No application change was needed. Test accounts were disabled and their sessions
revoked afterward. Added reference options were deactivated.

Run from server: node qa/role-edge-checks.mjs.
Individual results: role-edge-results.json.

Limits: this covers three admin writes per staff role, not every admin endpoint.
Remaining role/edge work includes the last-active-admin race in a dedicated empty
environment, remaining assessment role/wing combinations, publication write races
and portal-setting edge cases. The browser workflow is excluded at the owner's request.
