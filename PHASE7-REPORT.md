# TexIntel Phase 7 — evaluated monthly forecasting
Release: 23 December 2026 · Model artifact version 2.0.0

## Scope and implementation
- Four independently modeled public Indian cotton series, 230 original observations. Phase 6 CSV bytes, provenance, and Supabase configuration/functions/migrations are unchanged. No live database operations or deployment were performed.
- Calendar-month index; the three 60-observation series end December 2025 and have no missing months. S-6 has 50 observations through May 2026 and 15 missing calendar months. Missing history remains null; no market observations have been fabricated.
- Six fixed candidates: last observed price, seasonal last-year price (fallback to last observed if prior-year month missing), ARIMA(1,1,0), SARIMA(1,1,0) × (1,0,0,12), Random Forest and XGBoost. ARIMA/SARIMA use log prices and state-space missing-observation handling. Tree features are calendar lags 1/2/3/6/12, last observed value and its age, rolling observed mean and month sin/cos. Absent lag inputs use an explicitly flagged last-observed feature, not a newly fabricated price. Recursive forecasts use their own previous predictions, never future actuals.
- Fixed chronological calendar split approximately 60/20/20. Each validation origin refits using only data available at that point; candidate must forecast every eligible observed target in the same evaluation grid. Choose by equal-weight mean of 1-, 3- and 6-month validation MAE. Holdout begins after validation; for each rolling origin refit with earlier available observations (including earlier holdout months), evaluate only subsequent observed targets. No test performance enters selection. Final model refit on all observations produces six monthly point estimates. Test targets may overlap across horizons; not independent confidence samples.
- Forecast page shows estimates, holdout chart, material controls, baseline comparison, MAE/RMSE/MAPE and sample counts; source details retained. Matched uploaded series must have identical monthly observations, label, market and unit; other uploads have an explicit unsupported state. This is numerical identity, not independent verification of uploader claims.
- Python FastAPI GET /archive-forecasts returns the public release JSON only. Browser can use it with VITE_FORECAST_API_URL, pinning the response to bundled artifact. Missing/mismatched responses fall back to bundled evaluated outputs. No tokens or private uploads sent to the public service.
- Legacy private service endpoints are preserved but are not connected to this new monthly screen. The monthly release stores evaluated results and reproducible training code, not serialized model objects for inference on novel private series. Retrain/rebuild to publish a new archive. No fake confidence score or random forecast remains on this page.

## Measured results
Holdout MAPE (%), lower is better; not a confidence or accuracy percentage.

| Series | Selected (validation) | 1M | 3M | 6M | Test targets (1/3/6) |
|---|---|---:|---:|---:|---|
| Virudhunagar cotton kapas | Random Forest | 2.09 | 2.82 | 3.04 | 12/10/7 |
| Kanpur cotton lint | XGBoost | 4.17 | 4.70 | 5.53 | 12/10/7 |
| Nandyal cotton lint | Last observed price | 5.20 | 15.40 | 32.48 | 12/10/7 |
| S-6 cotton lint | Last observed price | 3.42 | 7.35 | 9.17 | 8/5/4 |

Equal-weight holdout MAE, in each series' own original units:
- Virudhunagar: 159.3513 vs naïve 212.4182 INR/quintal.
- Kanpur: 440.1440 vs naïve 479.9008 INR/quintal; XGBoost is worse than naïve at 1M despite better aggregate results.
- Nandyal: 2938.2960 INR/quintal, equal to selected naïve baseline.
- S-6: 4073.8833 INR/candy, equal to selected naïve baseline.

The Kanpur SARIMA and S-6 ARIMA candidate encountered non-convergence in validation. They are marked unavailable instead of assigning invented scores. Nandyal has high long-horizon errors. There is insufficient independent validation/calibration history for defensible prediction intervals, so none is presented. No model can infer missing recent market prices: as of this release, all displayed 1–6 month predictions are retrospective-origin estimates, not forward-looking December 2026 market forecasts. Obtain new official observations before making current predictions.

## Verification
| Test | Result |
|---|---|
| Production Vite build | Pass |
| TypeScript app + Node configs | Pass |
| ESLint | Pass |
| Python service / ML tests | 21 passed |
| Existing preprocessing tests | 5 passed |
| Existing JS CSV / provenance tests | 28 passed |
| Headless Chromium UI / responsive regression | 241 assertions, 0 failures |
| Local actual FastAPI HTTP + browser API/fallback integration | Pass |
| Historical CSV, .env, Supabase functions and migrations comparison | Unchanged |

Browser coverage: 8 routes × 6 widths (320,390,768,1024,1440,1920); 16 dark layout checks plus archive forecasts, source/horizon switching, matched/unrelated uploads, account gate, no page-wide horizontal overflow; mobile metrics converted to stacked cards after visual inspection. Desktop/mobile screenshot inspection performed. All Supabase requests in these tests were mocked/intercepted, not against live project. Local Python server was real. Browser tests are Chromium only, not every physical device. Existing build emits nonfatal stale Browserslist and chunk-size warnings; Python test dependencies emit deprecation warnings. No new SQL migration or deployment needed. Do not reset the current Supabase project.

## Reproduce
Frontend from folder containing package.json: npm ci; npm run dev; npm run build; npm run lint; npx tsc --noEmit -p tsconfig.app.json; npx tsc --noEmit -p tsconfig.node.json.
Python from ml-service: install requirements.txt in a virtual environment; python -m app.monthly_forecasts --export-csv; python -m pytest -q.
Tested with Python 3.12.16, NumPy 2.3.5, pandas 2.2.3, scikit-learn 1.8.0, statsmodels 0.15.0, XGBoost 3.5.0. CPU single-thread seeds fixed for tree models; dependency or platform differences can change results. JSON contains archive SHA-256, split, candidate comparisons, holdout actual/prediction pairs, final estimates and sample counts. See data/phase7_model_metrics.csv and data/phase7_monthly_estimates.csv. Estimates never appended to historical price file.
Browser test dependencies: playwright-core and @sparticuz/chromium (Linux), or set PLAYWRIGHT_CHROMIUM_EXECUTABLE to a local installed browser. Run node tests/ui-responsive.mjs . and node tests/phase7-api-browser.mjs . after npm run build and installing Python dependencies. Optional PLAYWRIGHT_MODULE/CHROMIUM_MODULE point to external package entrypoints.
