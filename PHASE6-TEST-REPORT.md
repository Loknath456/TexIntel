# Phase 6 verification and deployment notes

## Delivered
- A reproducible historical archive: 230 real published monthly values, four distinct cotton series, Jan 2021 to May 2026 overall (not full 2026 coverage).
- Combined CSV and optional separate kapas/lint CSVs, source register and transcribed table columns, Python normalization/quality script, per-series gap audit and source references.
- Navy/teal dashboard and analysis source selector. Authenticated eligible users can view the bundled public archive immediately, separate from uploaded private Supabase data. All existing private database/storage rules remain intact. Public source data itself are distributed in the frontend; do not use the archive mechanism to distribute private market files.
- Existing uploaded dataset reader honors CSV measurement metadata and labels uploader-attested vs demo provenance. Local upload prevalidation rejects mixed series units, markets, varieties, frequency and other metadata. Shared Edge validator also updated; review and redeploy process-dataset to enforce new metadata checks in the hosted function. No migration needed.
- For monthly observations, chart gaps are blank and period filters work in calendar months relative to latest sourced observation. No simulated daily forecasts for monthly observations. Legacy non-monthly uploads retain existing explicitly illustrative forecast UI; actual model training and delivery remain Phase 7.

## Tested
| Check | Result |
|---|---|
| npm run lint | PASS |
| TypeScript app and node checks | PASS |
| Vite production build | PASS |
| Node validation tests (19 inherited + 9 Phase 6) | 28/28 |
| Python preprocessing tests | 5/5 |
| Existing PostgreSQL policy regression with isolated PGlite fixture | 30/30 |
| Headless Chromium regression, original routes and new archive/real-upload cases | 227/227 |
| Total automated assertions/test cases across suites | 290/290 |

Browser uses intercepted Supabase requests, synthetic accounts and local official CSV fixture; no writes to live Supabase. Checks include 48 light-mode route/viewport combinations (all eight routes × six viewport widths), 16 dark-mode route checks, archive view at 320/390/768/1024/1440/1920, monthly filter/metadata, real upload parse, archived price anchors, disabled/unapproved/anonymous restrictions, no monthly fake forecasts and layout after resizing/dark-mode toggles. The expanded regression initially detected transient horizontal overflow on resize to mobile dark mode. Contained the chart rendering area and allowed responsive rendering to settle; final suite detected no page-wide overflow in checked stable layouts. External network calls intercepted. Representative archive mobile/desktop screens rendered. This is not a physical-device or cross-browser guarantee.

## Reproduce
Open project directory, use Node 24+ and Python 3:
```sh
npm ci
npm run lint
npx tsc --noEmit -p tsconfig.app.json
npx tsc --noEmit -p tsconfig.node.json
npm run build
python scripts/prepare_dataset.py --split
python -m unittest discover -s tests -p "test_prepare_dataset.py"
node --test tests/dataset-validation.test.mjs tests/phase6-data.test.mjs
npm install --no-save --package-lock=false @electric-sql/pglite playwright-core @sparticuz/chromium
node tests/rls-local.mjs .
node tests/ui-responsive.mjs .
```
Browser dependencies are optional local testing dependencies, not added to the original lockfile; the test is Linux headless Chromium by default, or specify PLAYWRIGHT_CHROMIUM_EXECUTABLE.

## Deliberate limitations / remaining work
- Data acquisition used the official published table extracts and manual transcription; not bulk market API access. No invented data, no daily observations manufactured and no full-year 2026 claim.
- Project preserves original .env, migrations, dependencies, Supabase Auth and private storage config, Python ML service and Navy/Teal styling. No live database read or write, new migration, function deployment or model training was performed for this phase. Previous user-reported live tests not independently rerun.
- Actual admin upload is a user-authorized action. Use archive mode without any writes; if you want persistent Supabase data, upload the combined CSV as Price Data and attest provenance. Verify completed status and the uploaded view.
- Phase 7 should use frequency-aware monthly features, a time-ordered backtest and gap-aware methodology; the unchanged Python ML service has not been revalidated for this archive. Existing build chunk-size and stale Browserslist notices are non-blocking.
