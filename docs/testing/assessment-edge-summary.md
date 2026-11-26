# Assessment roles and publication races

26 November 2026 — isolated QA database and HTTP endpoints.

33 new checks passed:
- Nine roles checked for own-wing access, other-wing access and self-assessment.
- Wing Head and Wing Officer without a wing could not open, claim or list submissions.
- Simultaneous submissions produced one status transition.
- Authors-only saves preserved other fields and returned the updated authors.
- Editing while submitting preserved a complete save or rejected the edit.
- Conflicting decisions produced one decision and matching status history.

Found and fixed: nested author replacement could report success while skipping the
abstract change during concurrent submission. The service now conditionally updates
and locks the editable publication before replacing authors in the same transaction.

The 28 existing author checks also passed. The assessment regression initially
assumed its fixture was on queue page one. Corrected that test to follow pagination.
See assessment-results.json for the final regression result.

Run from server: node qa/assessment-edge-checks.mjs.
These are metadata fixtures, not document rendering tests. Race checks exercise
observed interleavings; they do not prove every possible timing is safe.
Last-active-admin race and remaining portal-setting edge cases are still pending.
Browser workflow is excluded at the owner's request.
