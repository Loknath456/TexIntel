# TexIntel — Phase 4 backend integration audit and staging update
Historical Phase 4 report. See PHASE6-TEST-REPORT.md for current data integration and regression results.
Date: 23 December 2026.

## Live read-only verification

The original public Supabase configuration was used; no account password, service role key, SQL editor access, or admin session was used. No data was inserted, changed or deleted and no functions or migrations were deployed.

| Endpoint | Observed response | Meaning |
|---|---|---|
| Auth settings | HTTP 200 | Project auth endpoint reachable |
| profiles | HTTP 200, empty array | Unauthenticated request returned no rows |
| user_roles | HTTP 200, empty array | Unauthenticated request returned no rows |
| datasets | HTTP 200, empty array | Unauthenticated request returned no rows |
| processing_jobs | HTTP 200, empty array | Unauthenticated request returned no rows |
| datasets bucket lookup | HTTP 400 | Private bucket access not verified |
| admin-users | HTTP 401 | Unauthenticated request denied |
| admin-workflow | HTTP 401 | Unauthenticated request denied |
| process-dataset | HTTP 401 | Unauthenticated request denied |
| ml-api | HTTP 401 | Unauthenticated request denied |

Empty rows alone cannot establish that the live RLS configuration is correct or that any real records exist. HTTP 401 does not establish that every privileged action correctly checks roles. The deployed function versions, full live schema, active profile flags and authenticated operations remain unverified.

## Source audit and fixes

- Fix realtime dataset status from nonexistent 'processed' to the actual completed status. Refresh when updates/deletions affect data. Confirm realtime publication and delivery in staging; a manual refresh is available.
- Remove fallback to pending/processing datasets; require a session for market data and provide sign-in path.
- Shared, strict CSV/JSON validation in the frontend and processing function; reject partial/invalid rows, invalid dates, zero/negative/nonfinite prices, duplicates, invalid JSON and oversized files. CSV supports quoted fields including embedded commas, CRLF, BOM and escaped quotes.
- Processing now downloads and validates the actual stored file; only then marks it completed. Failure updates dataset status rather than falsely showing success. This is a validation workflow, not ML training.
- Admin upload checks function results and cleans up stored object if row insert fails; failed processing is reported accurately. Admin refresh checks API errors instead of falsely reporting success.
- Admin authorization checks active profile and role in the frontend and server functions. Admin stats check query errors, role display prefers admin when both roles exist, and role replacement uses service-role-only atomic RPC. One admin cannot disable/demote themselves using the Edge Function. Direct privileged SQL and direct admin RLS actions remain powerful; this is not a complete security guarantee.
- Password recovery state is captured before the auth client consumes its redirect; reset validates the new password without asking for an unrelated email. Existing short passwords can still be used to sign in. Sign-out now checks the returned error. Real password reset delivery/redirect testing remains required.
- ML proxy requires an eligible profile and completed price dataset for prediction, with admin-only metrics. Frontend forecast remains illustrative; ML service not integrated or retested.
- Simulated admin workflow explicitly reports preview completion and checks job status-update errors.

## Proposed database migration (not deployed)
File: supabase/migrations/20261223000000_enforce_account_access.sql.

Regular users must be approved and not disabled to view completed dataset records and their corresponding stored files. Admins do not require the approval flag but must have an existing, non-disabled profile. This intentionally changes access from any signed-in user; review existing accounts before applying. It removes direct self-insertion of profiles (signup trigger creates profiles). It restricts regular-user storage reads to completed files and provides a service-role-only atomic role-replacement function.

Review existing files and accounts in staging before deploying, especially users whose approval or disabled flags are NULL, missing profiles, duplicate observations, non-ISO dates, or prices represented as zero. These are now rejected/denied. Existing files are not converted automatically. The original .env and prior migrations are unchanged.

## Local tests
- Dataset validator: 19/19 Node tests passed.
- Database: 30/30 checks passed with PGlite (actual original migration SQL plus proposed new migration, applied to a minimal isolated PostgreSQL Supabase-schema fixture). Covers signup trigger, anonymous/pending/disabled/approved/admin read permissions, storage restrictions, self-approval denial, service-role-only role replacement, disabled admin denial. It is not a test of deployed hosted policies or actual Supabase Storage.
- UI: 200 browser assertions passed (196 prior checks plus 4 backend-related regression checks) on the backend-update build, with mock authentication and dataset responses.
- Lint, TypeScript application/config checks, Vite build passed. Existing nonblocking chunk size and Browserslist warnings remain.

## Reproduce
Open the folder containing package.json with Node 24+.

```sh
npm ci
npm run lint
npx tsc --noEmit -p tsconfig.app.json
npx tsc --noEmit -p tsconfig.node.json
npm run build
node --test tests/dataset-validation.test.mjs
node tests/live-readonly-probe.mjs
```

Optional local regression dependencies (not part of the delivered lockfile):
```sh
npm install --no-save --package-lock=false @electric-sql/pglite playwright-core @sparticuz/chromium
node tests/rls-local.mjs .
node tests/ui-responsive.mjs .
```

## Staging and live completion checklist

Do not run the new migration against production without inspecting existing profiles/admins, taking a backup, checking existing dataset format, and validating on a staging Supabase project. Use the Supabase dashboard/CLI signed in to your own account. Use a staging project configuration, not the supplied production connection, for write tests.

1. Verify actual tables, storage bucket, active admin profile and role, and existing approval status. Create dedicated test accounts through the application in staging.
2. Review and apply the proposed migration to staging. Confirm existing admins remain eligible. Existing deployed Edge Functions must be updated to match the migration, especially admin-users which now requires the atomic RPC.
3. Deploy updated process-dataset, admin-users, admin-workflow and ml-api functions to staging using the project's configured deployment workflow. Confirm the ML service is configured separately before exercising the ML endpoint. Do not copy server secrets into front-end .env.
4. Verify signup/email confirmation, sign-in/sign-out and password reset using the staging URL allowlist. Set the frontend URL and auth redirect URLs to the actual staging origin.
5. Verify regular pending account denied dataset reads; approve it, verify successful reads; disable it and verify access disappears. Confirm a regular user cannot call admin functions. Confirm administrator cannot demote/disable their own account via admin UI.
6. Upload a small known-valid CSV and confirm the storage object, dataset status, chart, and refresh. Upload an invalid file and confirm rejection and no false success. Validate news JSON separately (news page itself still uses samples).
7. Check whether datasets is included in the Supabase realtime publication and verify a completed dataset appears in an open dashboard. If realtime is unavailable, manual refresh still works.
8. Only after passing staging tests, plan deployment of reviewed changes to the existing live project. Retain backup and rollback plan. Re-run live checks with controlled test accounts.

No credentials are provided or required for the delivered offline tests.
