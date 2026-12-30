# TexIntel

Textile market analytics and planning workspace. This release updates the existing React + TypeScript frontend with the Industrial Navy and Teal design system.

## Run locally (Windows / macOS / Linux)

Open this directory (the one containing package.json) in VS Code, then run:

```sh
npm ci
npm run dev
```

Open http://localhost:8080. If that port is busy, Vite displays the actual URL in the terminal.

The supplied .env retains the original Supabase project URL and public/publishable key. It is ignored by Git. Do not put a Supabase service-role key or other server secrets into VITE_ variables.

## Checks and production build

```sh
npm run lint
npx tsc --noEmit -p tsconfig.app.json
npx tsc --noEmit -p tsconfig.node.json
npm run build
npm run preview
```

Vite preview defaults to http://localhost:4173. Production static files are generated in dist/.

## Project layout

- src/pages — home, sign-in/registration, dashboard, analysis, predictions, news, administration, not-found
- src/components — navigation, charts, cards, dialogs and shared controls
- src/index.css — design tokens, light/dark modes and responsive layout
- src/integrations/supabase — existing client and database types
- supabase/ — existing Edge Functions and migrations
- ml-service/ — existing standalone Python ML service and tests
- tests/ui-responsive.mjs — isolated browser regression tests
- UI-TEST-REPORT.md — scope, results, limits and reproduction instructions

The frontend continues to use the existing Supabase configuration and original data paths. Phase 7 Forecasts shows evaluated monthly historical-origin estimates for the matched public archive series. The sample industry news and subscription preview are not live integrations.

This archive contains source, not installed dependencies or generated build files. Use npm ci to reconstruct the original locked dependency versions.

## Backend update

See [Phase 4 backend audit and staging checklist](BACKEND-TEST-REPORT.md). The proposed migration and updated Edge Functions have not been deployed.

## Phase 6 — real historical cotton archive

Run normally with `npm ci` and `npm run dev`. Sign in with an approved account or active administrator. On Market overview or Price analysis, select **Official archive** to display the bundled public-source 230 monthly observations immediately; no storage write or migration is necessary. The app checks the current account before showing this workspace view. The archive itself is public market data shipped in the frontend, not a private Supabase object.

To use real data as the uploaded dataset, an administrator can download the combined CSV from the upload dialog (or use data/textile_historical_prices.csv), explicitly attest real provenance, and upload as Price Data. This action changes the configured database; only do it when you intend to. The existing completed-dataset rule and storage RLS stay in place. The uploaded view selects the latest completed dataset; a new upload does not delete previous datasets. The archive toggle never reads or writes private storage.

Do not upload a split CSV after the combined file unless you want the latest dataset to contain only that subset. No new migration required; the existing provenance column is used. To enforce added series-metadata checks server-side for callers outside the app, review and redeploy the updated process-dataset function in staging before production. Use the quoted-field-aware Phase 6 process-dataset function; earlier comma-split validators reject source references containing commas. No live changes were performed for Phase 6.

See DATASET-SOURCES.md, DATA-QUALITY-REPORT.md, PHASE6-TEST-REPORT.md.

## Phase 7 — evaluated monthly forecasting

No new migration or Supabase deployment is needed. In the same project root, run `npm ci` and `npm run dev`. In Forecasts choose Official archive or the uploaded combined historical CSV, choose a material, and switch between Forecast and Backtest with 1M/3M/6M horizons. Existing archive-compatible uploads are matched by material ID, unit, market, label, monthly frequency, every date and every price; unrelated/private or changed uploads do not receive misleading archive forecasts.

Results are bundled in `data/monthly_forecasts.json` and generated from the public archive by `ml-service/app/monthly_forecasts.py`. The fallback works without Python running. For the optional local Python API, see [ML service instructions](ml-service/README.md). See [Phase 7 report](PHASE7-REPORT.md) for evaluation and limits.
