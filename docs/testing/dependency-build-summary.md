# Dependency and build checks

Date: 25 November 2026.

- Client lint: Pass.
- Client production build: Pass, with a large JavaScript chunk warning.
- Client npm audit: 3 moderate package findings in the ESLint/minimatch chain.
- Client production-only audit: 0 findings.
- Server npm audit: 4 high and 2 moderate package findings.
- Server production-only audit: 4 high package findings in the Prisma tooling chain.

Counts include affected parent packages; they are not separate vulnerabilities.
High findings concern deepmerge-ts recursive merges and Effect regex processing,
reported through @prisma/config and prisma. Moderate findings concern minimatch,
reported through Nodemon on the server and ESLint on the client.
Production-only npm audit still includes Prisma through the installed dependency
graph. Runtime exploitability has not been demonstrated or ruled out.

npm proposes a major Prisma upgrade. No dependency upgrades were applied.
Plan a separate compatibility fix and rerun migrations, generation and API tests.

Build output: JavaScript 547.87 kB (165.12 kB gzip), CSS 42.15 kB.
Dashboard background and publication thumbnail are approximately 1.9 MB and 2.1 MB.
These are optimization candidates; browser load timing remains unmeasured.

Repeat: npm audit --json and npm audit --omit=dev --json in client and server;
npm run lint and npm run build in client.

The earlier browser approval confirmation was skipped at the owner's request.
Approval, release and PDF scrolling remain unverified in that browser workflow.
