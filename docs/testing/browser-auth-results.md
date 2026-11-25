# Browser authentication checks

Date: 25 November 2026.
Environment: Chrome desktop, frontend localhost:5174, API localhost:5001, database cdrd_kms_qa.
Scope: Intern and Super Admin. Other roles, browsers and mobile sizes are pending.

| Check | Result | Observed outcome |
|---|---|---|
| Anonymous library URL | Pass | Redirected to login |
| Incorrect password | Pass | Invalid credentials shown; form available to retry |
| Empty login | Pass | Username and password required; stayed on login |
| Intern login | Pass | Dashboard opened |
| Intern navigation | Pass | Home, Library, My Publications and Help shown |
| Intern assessment URL | Pass | Access Denied with dashboard return link |
| Intern logout | Pass | Returned to login |
| Super Admin login | Pass | Dashboard and admin/assessment/release links shown |
| Admin navigation | Pass | User Management loaded from sidebar |
| Refresh | Pass | Admin session and page restored |
| Sidebar collapse/expand | Pass | Both controls worked |
| Admin logout | Pass | Returned to login |
| First-login redirect | Pass | Change Password opened |
| First-login library URL | Pass | Returned to Change Password |

14 checks passed. No defect found in these checks.
Password submission in the browser, mobile layout, keyboard focus, session expiry in the browser and other roles remain pending.
API password and expiry checks are recorded separately in auth-results.json.

Test-only accounts used temporary credentials. No normal portal accounts were changed.
