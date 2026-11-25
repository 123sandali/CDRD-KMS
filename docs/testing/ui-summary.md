# Frontend usability checks

Date: 25 November 2026.
Browser: Chrome, isolated QA frontend and database.

## Layout results

Checked Home, Library, Create Publication, Users, Activity History and Publication Settings.
Each page was measured at widths 320, 768 and 1440.
All 18 observations fit the viewport with no broken images detected.
The Users table keeps its horizontal scroll inside the table area.

See ui-layout-results.json for measurements.
Evidence: evidence/UI-mobile-dashboard.png.

## Fixed and retested

| Issue | Fix | Browser result |
|---|---|---|
| Publication errors were not linked to fields | Added aria-invalid and error descriptions | Pass |
| Blank user filter caused an activity search error | Trim before applying the filter | Pass |
| Reset Password could open outside the current view | Focus and scroll to its input | Pass |

The earlier dropdown-message fix now shows Select a wing, Select a category and Select a publication type.

## Other checks

- Login keyboard order moved from username to password.
- Mobile navigation opened and closed after selecting a page.
- Appearance toggle worked with Space; the unsaved value was restored.
- Library search returned 5 sample papers; adding year 2025 returned zero; Clear restored 1009 results.
- No errors were captured in this browser session's error logs.

## Still pending

Other pages, other browsers, real mobile devices, complete keyboard-only tasks,
screen-reader testing, colour contrast and frontend performance.
File-upload browser tests remain pending from the earlier Chrome restriction.
The workbook's broader UI cases remain Not run until all their steps are complete.
